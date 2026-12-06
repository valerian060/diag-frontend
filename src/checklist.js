/**
 * Normalize an incoming `tasks` array from an SSE event into valid Task items.
 */
export function normalizeTasks(rawTasks) {
  if (!Array.isArray(rawTasks)) return [];

  return rawTasks
    .filter((task) => task && typeof task.id === 'string' && typeof task.question === 'string')
    .map((task) => ({
      id: task.id,
      question: task.question,
      expected_user_input_type: task.expected_user_input_type === 'toggle' ? 'toggle' : 'text',
    }));
}

/**
 * Return `[task, answerString]` pairs for every task that has a non-empty answer.
 */
export function getAnsweredTaskEntries(tasks, answers) {
  if (!Array.isArray(tasks) || !answers) return [];

  const entries = [];
  for (const task of tasks) {
    const raw = answers[task.id];
    if (task.expected_user_input_type === 'toggle') {
      if (raw === 'Yes' || raw === 'No') {
        entries.push([task, raw]);
      }
    } else if (typeof raw === 'string' && raw.trim()) {
      entries.push([task, raw.trim()]);
    }
  }
  return entries;
}

/**
 * Format answered checklist tasks into the backend's expected `query` payload:
 * `(<question> : <answer> // end of <id>)`
 */
export function formatChecklistSubmission(tasks, answers) {
  return getAnsweredTaskEntries(tasks, answers)
    .map(([task, answer]) => `(${task.question} : ${answer} // end of ${task.id})`)
    .join('\n');
}

/**
 * Format answered checklist tasks as a clean Markdown summary for the user bubble.
 */
export function formatChecklistDisplay(tasks, answers) {
  return getAnsweredTaskEntries(tasks, answers)
    .map(([task, answer]) => `- **${task.question}** ${answer}`)
    .join('\n');
}
