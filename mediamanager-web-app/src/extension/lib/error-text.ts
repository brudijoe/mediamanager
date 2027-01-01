/** What an error says to the user; the fallback for anything thrown that is not an Error. */
export function errorText(error: unknown, fallback: string): string {
    if (error instanceof Error) {
        return error.message;
    }
    return fallback;
}
