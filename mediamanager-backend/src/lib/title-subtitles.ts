// Uploaders often burn English subtitles into the video and mark this in the
// title, e.g. "[ENG SUB]", "(ENG/JPN)" or "| EN JP |". YouTube does not list
// burned-in subtitles as caption tracks, so the title is the only hint.
const ENGLISH_TOKENS = ['en', 'eng', 'english'];

// Text between (), [] or | |, e.g. "ENG SUB" in "[ENG SUB]".
const BRACKET_GROUP = /[[(|]([^[\]()|]+)[\])|]/g;

// Without brackets only uppercase counts, because "en" is a normal word in
// other languages (e.g. Spanish "en vivo").
const UPPERCASE_WORD = /(^|[^A-Za-z])(EN|ENG)([^A-Za-z]|$)/;

// Script_Extensions (scx) instead of Script, so Hangul punctuation and
// marks shared with other scripts count as Korean too.
const HANGUL = /\p{scx=Hangul}/u;

function containsEnglishToken(text: string): boolean {
    const tokens = text.toLowerCase().split(/[\s/,+&-]+/);
    return tokens.some((token) => ENGLISH_TOKENS.includes(token));
}

export function hasEnglishSubtitlesInTitle(title: string | null | undefined): boolean {
    if (!title) {
        return false;
    }

    for (const match of title.matchAll(BRACKET_GROUP)) {
        if (containsEnglishToken(match[1])) {
            return true;
        }
    }

    return UPPERCASE_WORD.test(title);
}

// Subtitles matter only for Korean videos; a title without Hangul
// (e.g. "A Town Called Panic (Full Movie)") is watched without them.
// Without a title we cannot tell yet, so the check keeps running.
export function needsSubtitles(title: string | null | undefined): boolean {
    if (!title) {
        return true;
    }
    return HANGUL.test(title);
}
