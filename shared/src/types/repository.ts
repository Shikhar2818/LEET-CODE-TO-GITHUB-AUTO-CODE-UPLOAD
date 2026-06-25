import type { RepositoryLayout } from "../constants/repository-layout";

export interface Repository {
  id: string;
  owner: string;
  name: string;
  branch: string;
  visibility: "public" | "private";
  layout: RepositoryLayout;
  createdAt: string;
}
