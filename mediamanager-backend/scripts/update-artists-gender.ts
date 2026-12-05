import { db } from '../src/db/index.js';
import { artistsTable } from '../src/db/schema.js';
import { isNull, or, eq } from 'drizzle-orm';

async function updateArtistsGender() {
    try {
        const result = await db
            .update(artistsTable)
            .set({ gender: 'female' })
            .where(or(isNull(artistsTable.gender), eq(artistsTable.gender, 'mixed')))
            .returning();
        
        console.log(`Updated ${result.length} artists to 'female' gender`);
        result.forEach(artist => {
            console.log(`  - ${artist.name} (ID: ${artist.id})`);
        });
    } catch (error) {
        console.error('Error updating artists:', error);
        process.exit(1);
    }
}

updateArtistsGender();
