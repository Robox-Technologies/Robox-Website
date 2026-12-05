// One delegated listener for every Copy button on the page.
document.addEventListener('click', (event) => {
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>(
        '.py-code-copy',
    )
    const source = button?.closest('.py-code')?.querySelector('pre.astro-code')
    if (!button || !source) return
    void navigator.clipboard.writeText(source.textContent ?? '').then(() => {
        button.textContent = 'Copied!'
        setTimeout(() => (button.textContent = 'Copy'), 1500)
    })
})
