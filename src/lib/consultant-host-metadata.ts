const hostedAssessments = new Set<string>();

export function markConsultantHostedAssessment(assessmentId: string) {
  const id = assessmentId.trim();
  if (id) hostedAssessments.add(id);
}

export function isConsultantHostedAssessment(assessmentId: string): boolean {
  return hostedAssessments.has(assessmentId.trim());
}

export function resetConsultantHostedAssessmentsForTests() {
  hostedAssessments.clear();
}