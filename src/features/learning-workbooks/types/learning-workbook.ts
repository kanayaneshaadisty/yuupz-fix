export type WorkbookMaterialRow = {
  title: string;
  description: string;
  content: string;
  position: number;
  estimatedMinutes: number;
};

export type WorkbookRubricCriterion = {
  id: string;
  title: string;
  description: string;
  max_score: number;
};

export type WorkbookAssignmentRow = {
  title: string;
  instructions: string;
  dueAt: Date;
  maxScore: number;
  rubricJson: string | null;
};

export type WorkbookQuestionRow = {
  prompt: string;
  points: number;
  options: string[];
  correctOption: number;
  explanation: string;
};

export type WorkbookQuizRow = {
  title: string;
  instructions: string;
  maxAttempts: number;
  position: number;
  materialTitle: string;
  questions: WorkbookQuestionRow[];
};

export type ParsedLearningWorkbook = {
  materials: WorkbookMaterialRow[];
  assignments: WorkbookAssignmentRow[];
  quizzes: WorkbookQuizRow[];
};

export type LearningWorkbookExport = {
  materials: WorkbookMaterialRow[];
  assignments: WorkbookAssignmentRow[];
  quizzes: WorkbookQuizRow[];
};

export type LearningWorkbookImportSummary = {
  materials: number;
  assignments: number;
  quizzes: number;
};
