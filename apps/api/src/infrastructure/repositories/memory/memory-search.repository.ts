import type { Search } from "../../../domain/search.js";
import type { SearchRepository } from "../search.repository.js";

export class MemorySearchRepository implements SearchRepository {
  private readonly searches = new Map<string, Search>();

  async save(search: Search): Promise<void> {
    this.searches.set(search.id, structuredClone(search));
  }

  async findById(id: string): Promise<Search | null> {
    const found = this.searches.get(id);
    return found ? structuredClone(found) : null;
  }
}
