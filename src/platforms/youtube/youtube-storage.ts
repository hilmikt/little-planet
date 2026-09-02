import { MemoryStorage } from "../../services/storage/memory-storage.js";

/**
 * Temporary in-memory adapter. Replace this with the official Playables
 * persistence mechanism once the target runtime and SDK are available.
 */
export class YouTubeStorage extends MemoryStorage {}
