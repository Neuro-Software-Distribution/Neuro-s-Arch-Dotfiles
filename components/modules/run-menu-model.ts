// Keep command matching and submission independent of GTK for regression checks.
export const matchingCommands = (commands: string[], input: string): string[] => {
    const query = input.trim().toLowerCase()
    if (/\s/.test(query)) return []
    return commands.filter(command => command.toLowerCase().includes(query))
        .sort((a, b) => {
            const ai = a.toLowerCase().indexOf(query), bi = b.toLowerCase().indexOf(query)
            return ai - bi || a.localeCompare(b)
        })
}

export const commandToRun = (input: string, selected: string | undefined, forceInput: boolean): string => {
    const typed = input.trim()
    if (!typed) return ""
    if (forceInput || /\s/.test(typed) || typed.includes("/") || typed === selected) return typed
    return selected || typed
}
