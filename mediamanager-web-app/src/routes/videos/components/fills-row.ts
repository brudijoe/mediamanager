/**
 * Which cards take the whole row of a grid with two columns, by the number of videos in each: one with
 * several videos needs the room, and a single one without a neighbour would leave a gap beside it.
 */
export function fillsRow(videoCounts: number[]): boolean[] {
    let isNextToPrevious = false;

    return videoCounts.map((count, index) => {
        if (isNextToPrevious) {
            isNextToPrevious = false;
            return false;
        }
        isNextToPrevious = count === 1 && videoCounts[index + 1] === 1;
        return !isNextToPrevious;
    });
}
