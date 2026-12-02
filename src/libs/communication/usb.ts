/**
 * Web Serial transport. USB CDC retransmits on its own, but the shared framer is still
 * needed: a `TextDecoderStream` splits wherever chunks fall, so a message can straddle reads.
 */

import { BaseTransport, delay } from './transportBase'
import { stageWrap, withTimeout } from './connectionDiagnostics'

const PI_VENDOR_ID = 0x2e8a

/** Longest any one teardown step may take; a lost device can leave them pending forever. */
const TEARDOWN_STEP_TIMEOUT_MS = 1000

/** Waits for `promise` to settle, for at most `TEARDOWN_STEP_TIMEOUT_MS`. Failures are logged, not thrown. */
function settleWithin(promise: Promise<unknown> | undefined): Promise<void> {
    if (!promise) return Promise.resolve()
    return Promise.race([
        promise.then(
            () => undefined,
            (error: unknown) => console.warn('USB teardown:', error),
        ),
        delay(TEARDOWN_STEP_TIMEOUT_MS),
    ])
}

export class USBCommunication extends BaseTransport {
    private port: SerialPort | null = null
    private textEncoder: TextEncoderStream | null = null
    private textDecoder: TextDecoderStream | null = null
    private currentWriter: WritableStreamDefaultWriter | null = null
    private currentReader: ReadableStreamDefaultReader | null = null
    private writerStreamClosed: Promise<void> = Promise.resolve()
    private readableStreamClosed: Promise<void> = Promise.resolve()

    private readonly handleUnplugBound = this.handleUnplug.bind(this)

    read(): void {
        // Held locally: `disconnect()` clears the field while a read is pending.
        const reader = this.currentReader
        if (!reader) return

        const readLoop = async () => {
            try {
                while (!this.destroyed && this.currentReader === reader) {
                    const { value, done } = await reader.read()

                    if (done) {
                        reader.releaseLock()
                        break
                    }

                    if (typeof value === 'string') {
                        this.ingest(value)
                    }
                }
            } catch (error) {
                console.warn('USB read error:', error)
            }

            // Still ours, so not ended by `disconnect()`: the board went away
            // (e.g. rebooted into BOOTSEL). Chrome doesn't always fire the
            // serial `disconnect` event for that, so this is the signal. Not
            // during a restart, which can bounce the port (see `handleUnplug`).
            if (
                this.currentReader === reader &&
                !this.destroyed &&
                !this.parent.getState().isRestarting
            ) {
                void this.parent.disconnect()
            }
        }

        void readLoop()
    }

    protected async sendRaw(data: Uint8Array): Promise<void> {
        if (!this.currentWriter || this.destroyed) {
            throw new Error('Could not write to Ro/Box!')
        }

        // The port is behind a TextEncoderStream. Lossless here: our traffic is all valid UTF-8.
        await this.currentWriter.write(this.decoder.decode(data))
    }

    async connect(port: SerialPort): Promise<void> {
        if (port.readable?.locked || port.writable?.locked) {
            throw new Error('Port already in use')
        }

        try {
            await stageWrap(
                'open',
                withTimeout(
                    port.open({ baudRate: 9600 }),
                    10000,
                    'USB connection timed out',
                ),
                'usb',
            )
        } catch {
            throw new Error(
                'We are unable to open the port on the Ro/Box! This could also be caused by another application using the USB port, like another webpage or app, please close these.',
            )
        }

        if (!port.writable || !port.readable) {
            throw new Error('The port is not readable/writable!')
        }

        // Only once it's really open: `isOpen()` reads this.
        this.port = port

        this.textEncoder = new TextEncoderStream()
        this.textDecoder = new TextDecoderStream()

        this.writerStreamClosed = this.textEncoder.readable.pipeTo(
            port.writable,
        )
        this.readableStreamClosed = port.readable.pipeTo(
            //@ts-expect-error There is a type mismatch in the Streams API typings that causes this to error, but it works correctly at runtime
            // as seen here https://github.com/microsoft/typescript/issues/62168
            this.textDecoder.writable as WritableStream<BufferSource>,
        )

        this.currentWriter = this.textEncoder.writable.getWriter()
        this.currentReader = this.textDecoder.readable.getReader()

        this.read()
    }

    /**
     * Reopens the already-permitted Pico port without the picker. A reset
     * re-enumerates the board as a new `SerialPort`, so the old one is torn
     * down and the permitted list asked again. Rejects while the board is
     * still rebooting; the caller retries.
     */
    async reconnect(): Promise<void> {
        await this.disconnect()

        const ports = await navigator.serial.getPorts()
        const port = ports.find(
            (candidate) => candidate.getInfo().usbVendorId === PI_VENDOR_ID,
        )
        if (!port) throw new Error('The Ro/Box is not back on USB yet.')

        await this.connect(port)
    }

    /** Whether the port is open - which outlives CONNECTED when a failed firmware check drops the status. */
    isOpen(): boolean {
        // Held until `disconnect()` tears it down: a port whose board has
        // gone still needs that teardown, whatever its streams now say.
        return this.port !== null
    }

    async request(): Promise<void> {
        try {
            const port = await navigator.serial.requestPort({
                filters: [{ usbVendorId: PI_VENDOR_ID }],
            })
            await this.parent.connect(port)
        } catch (error) {
            if (
                error instanceof DOMException &&
                error.name === 'NotFoundError'
            ) {
                this.parent.revertConnectionState()
                throw error
            }

            // Or `request()`'s CONNECTING is left spinning.
            this.parent.revertConnectionState()
            this.reportError(
                'Could not request Ro/Box! Make sure you have it connected via USB.',
            )
        }
    }

    /**
     * Also tears down a port whose board has already gone (e.g. rebooted into
     * BOOTSEL), where any of these calls can stay pending forever: the port
     * reads as closed straight away, and each step is bounded.
     */
    async disconnect(): Promise<void> {
        const { port, currentReader: reader, currentWriter: writer } = this
        this.port = null
        this.currentReader = null
        this.currentWriter = null
        this.textEncoder = null
        this.textDecoder = null
        this.resetBuffer()

        await settleWithin(reader?.cancel())
        await settleWithin(writer?.close())
        await settleWithin(
            Promise.all([this.readableStreamClosed, this.writerStreamClosed]),
        )
        await settleWithin(port?.close())
    }

    // Connecting is always an explicit `request()`; this only notices a board
    // being unplugged, or `parent` would keep reporting CONNECTED to a dead port.
    private async handleUnplug(event: Event): Promise<void> {
        if (!event.target || !('getInfo' in event.target)) return

        const port = event.target as SerialPort
        if (port.getInfo().usbVendorId !== PI_VENDOR_ID) return
        // A restart can bounce the port; that isn't the student unplugging it.
        if (this.parent.getState().isRestarting) return
        await this.parent.disconnect()
    }

    initialize(): void {
        navigator.serial?.addEventListener('disconnect', this.handleUnplugBound)
    }

    async destroy(): Promise<void> {
        navigator.serial?.removeEventListener(
            'disconnect',
            this.handleUnplugBound,
        )

        await super.destroy()
        this.port = null
    }
}
