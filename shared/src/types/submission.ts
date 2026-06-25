export interface Submission {
  problemNumber: number;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  language: string;
  runtime: string;
  memory: string;
  submissionTime: string;
  url: string;
  sourceCode: string;
  tags: string[];
}
