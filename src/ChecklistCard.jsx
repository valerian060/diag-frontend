import { useState } from 'react';
import { getAnsweredTaskEntries } from './checklist.js';

/**
 * Interactive checklist card rendered below an assistant message when `tasks`
 * are emitted by the diagnostic stream.
 */
export default function ChecklistCard({
  tasks,
  isSubmitted = false,
  submittedAnswers = null,
  isUploading = false,
  onSubmit,
}) {
  const [answers, setAnswers] = useState({});
  const effectiveAnswers = isSubmitted && submittedAnswers ? submittedAnswers : answers;
  const answeredCount = getAnsweredTaskEntries(tasks, effectiveAnswers).length;
  const isDisabled = isSubmitted || isUploading;

  const handleToggle = (taskId, value) => {
    if (isDisabled) return;
    setAnswers((previous) => ({
      ...previous,
      [taskId]: previous[taskId] === value ? undefined : value,
    }));
  };

  const handleTextChange = (taskId, value) => {
    if (isDisabled) return;
    setAnswers((previous) => ({
      ...previous,
      [taskId]: value,
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (isDisabled || answeredCount === 0) return;
    onSubmit(answers);
  };

  return (
    <form
      className={`checklist-card${isSubmitted ? ' checklist-card-submitted' : ''}`}
      onSubmit={handleSubmit}
      aria-label="Diagnostic checklist"
    >
      <div className="checklist-header">
        <span className="checklist-title">Quick checks</span>
        <span className="checklist-progress">
          {isSubmitted ? 'Submitted' : `${answeredCount} of ${tasks.length} answered`}
        </span>
      </div>

      <div className="checklist-items">
        {tasks.map((task) => {
          const currentValue = effectiveAnswers[task.id];
          return (
            <div className="checklist-item" key={task.id}>
              <label className="checklist-question" htmlFor={`task-${task.id}`}>
                {task.question}
              </label>

              {task.expected_user_input_type === 'toggle' ? (
                <div className="checklist-toggle-group" role="group" aria-label={task.question}>
                  {['Yes', 'No'].map((option) => {
                    const isSelected = currentValue === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        className={`checklist-toggle${isSelected ? ' is-selected' : ''}`}
                        aria-pressed={isSelected}
                        disabled={isDisabled}
                        onClick={() => handleToggle(task.id, option)}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <input
                  id={`task-${task.id}`}
                  className="checklist-input"
                  type="text"
                  placeholder="Enter reading or observation..."
                  value={typeof currentValue === 'string' ? currentValue : ''}
                  onChange={(event) => handleTextChange(task.id, event.target.value)}
                  disabled={isDisabled}
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="checklist-footer">
        <button
          className="checklist-submit"
          type="submit"
          disabled={isDisabled || answeredCount === 0}
        >
          {isSubmitted ? 'Submitted' : 'Submit Checklist'}
        </button>
      </div>
    </form>
  );
}
