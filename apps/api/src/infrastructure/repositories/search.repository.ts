import type { Search } from "../../domain/search.js";

export interface SearchRepository {
  /** Inserts the search or replaces the stored one with the same id. */
  save(search: Search): Promise<void>;
  findById(id: string): Promise<Search | null>;
}
