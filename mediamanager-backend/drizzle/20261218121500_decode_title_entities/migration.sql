-- YouTube Music sent some characters as numeric HTML entities (e.g. the song "⟡" of
-- tripleS' EVOLution as "&#10209;"). New imports decode them; this fixes saved titles.
CREATE FUNCTION decode_numeric_entities(input text) RETURNS text AS $$
DECLARE
    result text := input;
    match text[];
    code_point integer;
BEGIN
    LOOP
        match := regexp_match(result, '&#([xX][0-9a-fA-F]+|[0-9]+);');
        EXIT WHEN match IS NULL;
        IF left(match[1], 1) IN ('x', 'X') THEN
            code_point := ('x' || lpad(substr(match[1], 2), 8, '0'))::bit(32)::integer;
        ELSE
            code_point := match[1]::integer;
        END IF;
        result := replace(result, '&#' || match[1] || ';', chr(code_point));
    END LOOP;
    RETURN result;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
UPDATE "album_tracks" SET "title" = decode_numeric_entities("title") WHERE "title" ~ '&#([xX][0-9a-fA-F]+|[0-9]+);';
--> statement-breakpoint
UPDATE "albums" SET "title" = decode_numeric_entities("title") WHERE "title" ~ '&#([xX][0-9a-fA-F]+|[0-9]+);';
--> statement-breakpoint
UPDATE "albums" SET "artistName" = decode_numeric_entities("artistName") WHERE "artistName" ~ '&#([xX][0-9a-fA-F]+|[0-9]+);';
--> statement-breakpoint
DROP FUNCTION decode_numeric_entities(text);
