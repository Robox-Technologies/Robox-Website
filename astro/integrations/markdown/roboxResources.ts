import type { Plugin } from 'unified'
import type { VFile } from 'vfile'
import type { Root, RootContent, Parent, Code, Blockquote, Text } from 'mdast'
import { CALLOUT_LABELS, type CalloutKind } from '../../../src/features/resources/callouts'

/** A generated HTML element: any mdast node with `data.hName` becomes that element. */
type DocsElement = Parent & { type: 'docsElement' }

/** Where CMS articles (resources, community posts) live. Only files under these get this treatment. */
export const RESOURCE_ARTICLES_DIR = 'src/features/resources/articles/'
export const COMMUNITY_ARTICLES_DIR = 'src/features/community/articles/'

export function isCmsArticle(file: VFile): boolean {
    const path = file.path?.replaceAll('\\', '/') ?? ''
    return [RESOURCE_ARTICLES_DIR, COMMUNITY_ARTICLES_DIR].some((dir) => path.includes(`/${dir}`))
}

/**
 * Turns plain Markdown into styled code blocks and callouts, so articles need no HTML:
 *
 * - ```python title="square.py"  → titled code block with a Copy button
 * - ```output (right after one)  → the "Output" panel under that block
 * - > [!TIP] Optional title      → callout (TIP, WARNING or TRY)
 *
 * Styled by src/features/resources/styles/codeAndCallouts.css.
 */
const plugin: Plugin<[], Root> = () => (tree, file) => {
    if (!isCmsArticle(file)) return
    transform(tree)
}

function transform(parent: Parent): void {
    const children: (RootContent | DocsElement)[] = []
    for (const node of parent.children) {
        const previous = children.at(-1)
        if (node.type === 'code' && node.lang === 'output') {
            const output = outputPanel(node.value)
            if (previous && isCodeFigure(previous)) {
                previous.children.push(output as unknown as RootContent)
            } else {
                children.push(element('figure', ['py-code'], [output]))
            }
        } else if (node.type === 'code') {
            children.push(codeFigure(node))
        } else if (node.type === 'blockquote' && calloutKind(node)) {
            children.push(callout(node))
        } else {
            if ('children' in node) transform(node)
            children.push(node)
        }
    }
    parent.children = children as RootContent[]
}

function codeFigure(code: Code): DocsElement {
    const title = /title="([^"]*)"/.exec(code.meta ?? '')?.[1] ?? languageLabel(code.lang)
    const bar = element('figcaption', ['py-code-bar'], [
        element('span', ['py-code-title'], [text(title)]),
        element('button', ['py-code-copy', 'button-interactive', 'button-interactive-light'], [text('Copy')], {
            type: 'button',
        }),
    ])
    return element('figure', ['py-code'], [bar, code])
}

function outputPanel(value: string): DocsElement {
    return element('div', ['py-code-output'], [
        element('p', ['py-code-output-label'], [text('Output')]),
        element('pre', [], [text(value)]),
    ])
}

function languageLabel(lang: string | null | undefined): string {
    if (!lang || lang === 'python' || lang === 'py') return 'Python'
    return lang
}

const CALLOUT_MARKER = /^\[!(\w+)\][ \t]*([^\n]*)\n?/

function calloutKind(quote: Blockquote): CalloutKind | undefined {
    const first = firstText(quote)
    const kind = first && CALLOUT_MARKER.exec(first.value)?.[1].toLowerCase()
    return kind && kind in CALLOUT_LABELS ? (kind as CalloutKind) : undefined
}

function callout(quote: Blockquote): DocsElement {
    const kind = calloutKind(quote)!
    const first = firstText(quote)!
    const [marker, , customTitle] = CALLOUT_MARKER.exec(first.value)!
    first.value = first.value.slice(marker.length)

    // `> [!TIP]` on a line of its own leaves an empty first paragraph behind.
    const body: Blockquote = {
        type: 'blockquote',
        children: quote.children.filter(
            (child) => !(child.type === 'paragraph' && child.children.every((c) => c.type === 'text' && !c.value.trim())),
        ),
    }
    transform(body)

    const title = element('p', ['callout-title'], [text(customTitle.trim() || CALLOUT_LABELS[kind])])
    return element('aside', ['callout', `callout-${kind}`], [title, ...body.children])
}

function firstText(quote: Blockquote): Text | undefined {
    const paragraph = quote.children[0]
    const first = paragraph?.type === 'paragraph' ? paragraph.children[0] : undefined
    return first?.type === 'text' ? first : undefined
}

function isCodeFigure(node: Parent | RootContent): node is DocsElement {
    const classes = (node.data as { hProperties?: { className?: string[] } } | undefined)?.hProperties?.className
    return node.type === 'docsElement' && !!classes?.includes('py-code')
}

function element(
    tagName: string,
    className: string[],
    children: (RootContent | DocsElement)[],
    properties: Record<string, string> = {},
): DocsElement {
    return {
        type: 'docsElement',
        data: { hName: tagName, hProperties: { className, ...properties } },
        children,
    } as DocsElement
}

function text(value: string): Text {
    return { type: 'text', value }
}

export default plugin
