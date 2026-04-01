export function reviewResponse(responseText) {
    const doneMatch = responseText.match(/^DONE:\s*(.+)$/m);
    if (doneMatch) {
        return {
            isDone: true,
            summary: doneMatch[1].trim(),
        };
    }
    return { isDone: false };
}
//# sourceMappingURL=reviewer.js.map