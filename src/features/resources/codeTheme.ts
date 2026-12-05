// Shiki theme for resource articles. The Python editor's palette (pythonEditor/config/theme.ts), darkened so every
// token clears WCAG AA (4.5:1) on the #f8f8f8 code background.
export const roboxCodeTheme = {
    name: 'robox',
    type: 'light' as const,
    colors: {
        'editor.background': '#f8f8f8',
        'editor.foreground': '#405c64',
    },
    tokenColors: [
        {
            scope: ['comment', 'punctuation.definition.comment'],
            settings: { foreground: '#636363', fontStyle: 'italic' },
        },
        {
            scope: ['string', 'punctuation.definition.string'],
            settings: { foreground: '#4f7619' },
        },
        {
            scope: ['constant.character.escape'],
            settings: { foreground: '#ff6166' },
        },
        {
            scope: ['constant.numeric', 'constant.language'],
            settings: { foreground: '#7a5a00', fontStyle: 'bold' },
        },
        {
            scope: [
                'keyword',
                'storage.type',
                'storage.modifier',
                'keyword.control',
                'keyword.operator.logical',
            ],
            settings: { foreground: '#1a6fa3', fontStyle: 'bold' },
        },
        {
            scope: [
                'entity.name.function',
                'support.function',
                'meta.function-call.generic',
            ],
            settings: { foreground: '#b8323a' },
        },
        {
            scope: ['entity.name.type', 'support.type', 'entity.name.class'],
            settings: { foreground: '#1a6fa3' },
        },
        {
            scope: ['punctuation', 'keyword.operator'],
            settings: { foreground: '#5c6b70' },
        },
    ],
}
