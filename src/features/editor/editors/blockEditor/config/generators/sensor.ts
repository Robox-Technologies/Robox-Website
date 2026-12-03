import { pythonGenerator, Order } from 'blockly/python'
import { COLOR_PALETTE } from '@/data/colorPalette'

const hexToName: Record<string, string> = Object.fromEntries(
    COLOR_PALETTE.map((color) => [color.hex, color.name]),
)
pythonGenerator.forBlock['ultrasonic_distance'] = function () {
    const code = 'ultrasonic.distance()'

    return [code, Order.ATOMIC]
}
pythonGenerator.forBlock['sensor_bool'] = function (block) {
    const dropdown_sensor = block.getFieldValue('sensor')
    const colour_colour = block.getFieldValue('colour')

    const read = dropdown_sensor === '1' ? 'read_right_line' : 'read_left_line'
    const code = `${colour_colour === '#ffffff' ? '' : 'not '}line.${read}() == 0`
    return [code, Order.NONE]
}
pythonGenerator.forBlock['distance_bool'] = function (block, generator) {
    const dropdown_equality = block.getFieldValue('equality')

    const value_number = generator.valueToCode(block, 'number', Order.ATOMIC)

    const code = `ultrasonic.distance() ${dropdown_equality} ${value_number}`
    return [code, Order.NONE]
}
pythonGenerator.forBlock['color_sensor_calibrate'] = function () {
    const code = 'color_sensor.calibrate()\n'
    return code
}

pythonGenerator.forBlock['color_sensor_is_colour'] = function (block) {
    const hex = block.getFieldValue('colour').toLowerCase()

    if (!isStandardHex(hex)) {
        const supportedColors = Object.keys(hexToName).join(', ')
        throw new Error(
            `Unrecognized hex colour: ${hex}. Supported colors are: ${supportedColors}`,
        )
    }

    const colourName = hexToName[hex]
    const code = `color_sensor.closest_colour_name() == '${colourName}'`
    return [code, Order.NONE]
}
pythonGenerator.forBlock['color_sensor_value'] = function () {
    const code = 'color_sensor.closest_colour_name()'
    return [code, Order.ATOMIC]
}
function isStandardHex(hex: string): hex is keyof typeof hexToName {
    return hex in hexToName
}
