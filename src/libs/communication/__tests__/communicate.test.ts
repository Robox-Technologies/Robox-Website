/** Connection lifecycle: what the website tells the board, and what it survives. */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Pico } from '../communicate'
import { BaseTransport } from '../transportBase'
import { BluetoothCommunication } from '../webBle'
import { FrameReader, Kind, encodeFrame } from '../frames'
import { COMMANDS } from '../protocol'
import { ConnectionStatus, FirmwareStatus } from 'src/types/communication'

const encoder = new TextEncoder()
const decoder = new TextDecoder()

/** Records what the host sends and lets a test answer as the board would. */
class FakeTransport extends BaseTransport {
    written: Uint8Array[] = []
    connects = 0
    disconnects = 0
    failWrites = false

    async request(): Promise<void> {}

    async connect(): Promise<void> {
        this.connects += 1
    }

    async disconnect(): Promise<void> {
        this.disconnects += 1
    }

    read(): void {}

    protected async sendRaw(data: Uint8Array): Promise<void> {
        if (this.failWrites) throw new Error('link is gone')
        this.written.push(new Uint8Array(data))
    }

    /** The command names the host has sent, in order. */
    commands(): string[] {
        const reader = new FrameReader()
        const names: string[] = []
        for (const chunk of this.written) {
            for (const frame of reader.feed(chunk).frames) {
                if (frame.kind === Kind.COMMAND) {
                    names.push(decoder.decode(frame.payload))
                }
            }
        }
        return names
    }

    /** Push text at the host exactly as it arrived on the link. */
    deliver(text: string): void {
        this.ingestBytes(encoder.encode(text))
    }

    /** Answer as the board does: one REPLY frame carrying a device message. */
    reply(type: string, message: unknown): void {
        this.ingestBytes(
            encodeFrame(
                0,
                Kind.REPLY,
                encoder.encode(JSON.stringify({ type, message })),
            ),
        )
    }
}

function connected() {
    const pico = new Pico()
    const transport = new FakeTransport(pico)
    // The constructor is the only way in; `communication` is deliberately
    // private, and a fake transport is the point of the test.
    ;(pico as unknown as { communication: BaseTransport }).communication =
        transport

    const errors: string[] = []
    pico.on('error', (event) => errors.push(event.message))

    return { pico, transport, errors }
}

describe('releasing the board', () => {
    it('sends disconnect_device before tearing the link down', async () => {
        const { pico, transport } = connected()

        await pico.connect({} as never)
        transport.reply('firmware', '2.6.0+proto2')
        expect(pico.getState().connectionStatus).toBe(
            ConnectionStatus.CONNECTED,
        )

        await pico.disconnect()

        expect(transport.commands()).toEqual([
            COMMANDS.FIRMWARE_CHECK,
            COMMANDS.DISCONNECT,
        ])
        expect(transport.disconnects).toBe(1)
    })

    it('releases the board before swapping the transport out', async () => {
        const { pico, transport } = connected()

        await pico.connect({} as never)
        transport.reply('firmware', '2.6.0+proto2')

        // Switching the toggle from USB to Bluetooth. Without the release the
        // board keeps claiming USB.
        await pico.setCommunicationMethod('WebBluetooth')

        expect(transport.commands()).toContain(COMMANDS.DISCONNECT)
    })

    it('stays quiet when the link has already dropped', async () => {
        const { pico, transport, errors } = connected()

        await pico.connect({} as never)
        transport.reply('firmware', '2.6.0+proto2')

        // An unexpected disconnect: the transport is there, but dead.
        transport.failWrites = true
        await pico.disconnect()

        expect(errors).toEqual([])
        expect(pico.getState().connectionStatus).toBe(
            ConnectionStatus.DISCONNECTED,
        )
    })
})

describe('a dropped Bluetooth link', () => {
    it('propagates whatever the device is called', () => {
        const pico = new Pico()
        const transport = new BluetoothCommunication(pico)

        let disconnected = false
        pico.disconnect = async () => {
            disconnected = true
        }

        // Boards are named things like Robox20. Filtering this event on a
        // 'RoBox' prefix left the app in CONNECTED with nothing behind it.
        ;(
            transport as unknown as {
                handleDisconnected: (event: Event) => void
            }
        ).handleDisconnected({
            target: { name: 'Robox20' },
        } as unknown as Event)

        expect(disconnected).toBe(true)
    })
})

describe('module chatter on the shared link', () => {
    it('does not swallow the frame it arrives glued to', async () => {
        const { pico, transport } = connected()

        await pico.connect({} as never)

        // The module reports link state on the same UART and terminates none
        // of it, so it lands in front of the next frame.
        transport.deliver('OK+CONN')
        transport.reply('firmware', '2.6.0+proto2')

        expect(pico.getState().firmwareStatus).toBe(FirmwareStatus.UP_TO_DATE)
        expect(pico.getState().connectionStatus).toBe(
            ConnectionStatus.CONNECTED,
        )
    })

    it('cannot grow the receive buffer without bound', async () => {
        const { pico, transport } = connected()

        await pico.connect({} as never)
        for (let i = 0; i < 2000; i += 1) transport.deliver('OK+LOST')

        // And the link still works afterwards.
        transport.reply('firmware', '2.6.0+proto2')
        expect(pico.getState().firmwareStatus).toBe(FirmwareStatus.UP_TO_DATE)
    })
})

describe('a refused firmware check', () => {
    it("reports the board's reason instead of blaming its firmware", async () => {
        vi.useFakeTimers()
        try {
            const { pico, transport, errors } = connected()

            await pico.connect({} as never)
            transport.reply('error', 'Already connected over another interface')

            expect(errors).toHaveLength(1)
            expect(errors[0]).toContain(
                'Already connected over another interface',
            )
            // Saying otherwise sends the user off to reflash a healthy board.
            expect(errors[0]).not.toContain('firmware 2.0.0')
            expect(pico.getState().firmwareStatus).toBe(FirmwareStatus.UNKNOWN)
            expect(pico.getState().connectionStatus).toBe(
                ConnectionStatus.DISCONNECTED,
            )

            // Useless as well as rude: the reset would go over the interface
            // that just refused us.
            expect(transport.commands()).toEqual([COMMANDS.FIRMWARE_CHECK])

            // And no second, contradictory complaint when it times out.
            await vi.advanceTimersByTimeAsync(10_000)
            expect(errors).toHaveLength(1)
        } finally {
            vi.useRealTimers()
        }
    })

    it("doesn't restart the board when it refuses colour mode", async () => {
        const { pico, transport, errors } = connected()

        await pico.connect({} as never)
        transport.reply('firmware', '2.6.0+proto2')
        pico.colorMode()
        transport.reply('error', 'No colour sensor attached')

        // A restart drops the link, and the calibration page re-sends
        // colorMode() on reconnect - an endless loop.
        expect(errors).toEqual(['No colour sensor attached'])
        expect(pico.getState().connectionStatus).toBe(
            ConnectionStatus.CONNECTED,
        )
        await Promise.resolve()
        expect(transport.commands()).not.toContain(COMMANDS.RESTART)
    })

    it('still restarts the board on an error outside a check', async () => {
        const { pico, transport } = connected()

        await pico.connect({} as never)
        transport.reply('firmware', '2.6.0+proto2')
        transport.reply('error', 'ZeroDivisionError: divide by zero')

        expect(pico.getState().connectionStatus).toBe(
            ConnectionStatus.RESTARTING,
        )
        // restart() fires the write without awaiting it, and every write now
        // goes through BaseTransport's send queue - a microtask hop that
        // wasn't there before - so this can't be asserted synchronously.
        await vi.waitFor(() => {
            expect(transport.commands()).toContain(COMMANDS.RESTART)
        })
    })
})

describe('rebooting into the bootloader', () => {
    beforeEach(() => {
        vi.useFakeTimers()
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    /** Everything sent outside a frame, i.e. typed at the REPL. */
    function rawText(transport: FakeTransport): string {
        return transport.written
            .map((chunk) => decoder.decode(chunk))
            .filter((text) => !text.startsWith(String.fromCharCode(1)))
            .join('')
    }

    it('uses the framed command when the board understands it', async () => {
        const { pico, transport, errors } = connected()

        const rebooted = pico.rebootIntoBootloader()
        await vi.advanceTimersByTimeAsync(0)
        expect(transport.commands()).toEqual([COMMANDS.BOOTLOADER])

        // The board rebooting drops the wire.
        await pico.disconnect()

        await expect(rebooted).resolves.toBe(true)
        expect(rawText(transport)).toBe('')
        expect(errors).toEqual([])
    })

    it('falls back to the REPL when the framed command changes nothing', async () => {
        const { pico, transport, errors } = connected()

        const rebooted = pico.rebootIntoBootloader()
        await vi.advanceTimersByTimeAsync(1500)
        expect(rawText(transport)).toBe(COMMANDS.KEYBOARD_INTERRUPT)

        // Nothing else until the REPL has had time to come up.
        await vi.advanceTimersByTimeAsync(299)
        expect(rawText(transport)).toBe(COMMANDS.KEYBOARD_INTERRUPT)
        await vi.advanceTimersByTimeAsync(1)
        expect(rawText(transport)).toBe(
            `${COMMANDS.KEYBOARD_INTERRUPT}import machine\rmachine.bootloader()\r`,
        )

        await pico.disconnect()

        await expect(rebooted).resolves.toBe(true)
        expect(errors).toEqual([])
    })

    it('reports failure quietly when neither route reboots the board', async () => {
        const { pico, errors } = connected()

        const rebooted = pico.rebootIntoBootloader()
        await vi.advanceTimersByTimeAsync(1500 + 300 + 3000)

        await expect(rebooted).resolves.toBe(false)
        expect(errors).toEqual([])
    })

    it('stays quiet when the framed write itself fails', async () => {
        const { pico, transport, errors } = connected()
        transport.failWrites = true

        const rebooted = pico.rebootIntoBootloader()
        await vi.advanceTimersByTimeAsync(1500 + 300 + 3000)

        await expect(rebooted).resolves.toBe(false)
        expect(errors).toEqual([])
    })

    it('leaves bootloaderMode reporting the failure itself', async () => {
        const { pico, errors } = connected()

        const done = pico.bootloaderMode()
        await vi.advanceTimersByTimeAsync(1500 + 300 + 3000)
        await done

        expect(errors).toEqual([
            'Ro/Box did not reboot into bootloader mode. Try again, or follow the manual steps below.',
        ])
    })
})

describe('a firmware check that fails', () => {
    beforeEach(() => {
        vi.useFakeTimers()
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    function watchBootloader(pico: Pico): () => boolean {
        let entered = false
        pico.on('bootloaderEntered', () => {
            entered = true
        })
        return () => entered
    }

    it('reports an out-of-date board without rebooting it', async () => {
        const { pico, transport, errors } = connected()
        const entered = watchBootloader(pico)

        await pico.connect({} as never)
        transport.reply('firmware', '2.2.0+proto2')
        await vi.advanceTimersByTimeAsync(10_000)

        expect(transport.commands()).toEqual([COMMANDS.FIRMWARE_CHECK])
        expect(transport.written).toHaveLength(1)
        expect(entered()).toBe(false)
        expect(errors).toHaveLength(1)
        expect(errors[0]).toContain('2.2.0')
        expect(pico.getState().firmwareStatus).toBe(FirmwareStatus.OUT_OF_DATE)
    })

    it('reports a silent board without rebooting it', async () => {
        const { pico, transport, errors } = connected()
        const entered = watchBootloader(pico)

        await pico.connect({} as never)
        await vi.advanceTimersByTimeAsync(10_000)

        expect(transport.commands()).toEqual([COMMANDS.FIRMWARE_CHECK])
        expect(transport.written).toHaveLength(1)
        expect(entered()).toBe(false)
        expect(errors).toHaveLength(1)
        expect(pico.getState().firmwareStatus).toBe(FirmwareStatus.NO_RESPONSE)
    })
})
