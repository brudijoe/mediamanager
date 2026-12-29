/** For sorting by name without regard to upper and lower case, so "aespa" stands beside "ARTMS" and not after "tripleS". */
export function compareNames(first: string, second: string): number {
    return first.localeCompare(second, undefined, { sensitivity: "base" });
}
