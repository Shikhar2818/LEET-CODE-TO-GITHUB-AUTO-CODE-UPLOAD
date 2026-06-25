export const REPOSITORY_LAYOUT = {
  EASY_MEDIUM_HARD: "EasyMediumHard",
  PROBLEM_FOLDERS: "ProblemFolders",
} as const;

export type RepositoryLayout =
  (typeof REPOSITORY_LAYOUT)[keyof typeof REPOSITORY_LAYOUT];
