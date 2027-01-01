/** The records of works on the disk. Their form is in `src/workRecord.ts`. */
import { promises } from 'fs';
import { join } from 'path';
import { allRecordsOfWork, type NamedWork, projectOfRecord, readRecord, recordFileName, textOfRecord, type WorkRecord, WORKS_FOLDER } from '../workRecord';
import { patiently, replaceMemory } from './memory';
import { bridgeFolder, ifThere, type Outside, Refusal } from './outside';

export interface StoredRecord {
	/** The name of its file. */
	name: string;
	record: WorkRecord;
}

/** The records of one project. `project` is the hash of its main folder. */
export function projectWorks(project: string, outside: Outside) {
	const folder = join(bridgeFolder(outside), WORKS_FOLDER);

	async function look() {
		const whole: StoredRecord[] = [];
		const broken: string[] = [];
		let hasNewer = false;
		for (const name of (await ifThere(promises.readdir(folder))) ?? []) {
			if (projectOfRecord(name) !== project) continue;
			const text = await patiently(() => ifThere(promises.readFile(join(folder, name), 'utf8')));
			// Another bridge has just deleted it.
			if (text === undefined) continue;
			const read = readRecord(text);
			if (read.is === 'whole') whole.push({ name, record: read.record });
			else if (read.is === 'broken') broken.push(name);
			else hasNewer = true;
		}
		return { whole, broken, hasNewer };
	}

	return {
		/** All that can be read. A newer one could be the one of any work, so then nothing is known for certain. */
		async read(): Promise<StoredRecord[]> {
			const { whole, hasNewer } = await look();
			if (hasNewer) throw new Refusal('A newer bridge has written a record of this project. Start a new Claude session.');
			return whole;
		},

		/** Without `name`, the record gets a file of its own. A broken one there is replaced. */
		async save(record: WorkRecord, name = recordFileName(project, record.work)): Promise<void> {
			await promises.mkdir(folder, { recursive: true, mode: 0o700 });
			await replaceMemory(join(folder, name), textOfRecord(record));
		},

		/** Deletes every record of a work, also a broken one. It is no error when there is none. One of a newer form stays. */
		async remove(work: NamedWork): Promise<void> {
			const { whole, broken } = await look();
			const own = recordFileName(project, work.work);
			const names = [...allRecordsOfWork(whole, work).map(({ name }) => name), ...broken.filter((name) => name === own)];
			for (const name of names) await patiently(() => ifThere(promises.unlink(join(folder, name))));
		},
	};
}
