// Geometry shared by the Signal Directory renderer and its interaction tests.
export const directoryRowShape = (left: number, top: number, right: number, height: number): number[][] => {
    const cut = Math.min(10, height / 3, (right - left) / 3)
    const bottom = top + height
    return [[left, top], [right - cut, top], [right, top + cut],
        [right, bottom], [left + cut, bottom], [left, bottom - cut]]
}

// Prefer the space below a row, but use the space above when it shows more menu
// content. Both pointer and keyboard use the resulting bounded rectangle.
export const placeDirectoryMenu = (anchor: number, rowHeight: number, fullHeight: number, top: number, bottom: number) => {
    const below = Math.max(0, bottom - anchor)
    const aboveEnd = Math.max(top, anchor - rowHeight)
    const above = Math.max(0, aboveEnd - top)
    const useAbove = fullHeight > below && above > below
    const available = useAbove ? above : below
    const height = Math.min(fullHeight, available)
    const y = useAbove ? aboveEnd - height : anchor
    return { y, height, maxScroll: Math.max(0, fullHeight - height) }
}
