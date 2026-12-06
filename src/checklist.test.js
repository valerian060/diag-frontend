import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatChecklistDisplay,
  formatChecklistSubmission,
  normalizeTasks,
} from './checklist.js';

test('normalizeTasks filters invalid items and defaults unknown input types to text', () => {
  const tasks = normalizeTasks([
    { id: 'q1', question: 'Is the valve open?', expected_user_input_type: 'toggle' },
    { id: 'q2', question: 'TDS reading?', expected_user_input_type: 'text' },
    { id: 'q3', question: 'Extra note' },
    null,
    { question: 'Missing id' },
  ]);

  assert.deepEqual(tasks, [
    { id: 'q1', question: 'Is the valve open?', expected_user_input_type: 'toggle' },
    { id: 'q2', question: 'TDS reading?', expected_user_input_type: 'text' },
    { id: 'q3', question: 'Extra note', expected_user_input_type: 'text' },
  ]);
});

test('formatChecklistSubmission formats answered tasks and skips unanswered ones', () => {
  const tasks = [
    { id: 'q1', question: 'Did you verify the feed valve is fully open?', expected_user_input_type: 'toggle' },
    { id: 'q2', question: 'If flow is still weak, enter your TDS reading.', expected_user_input_type: 'text' },
    { id: 'q3', question: 'Any leak visible?', expected_user_input_type: 'toggle' },
  ];

  const answers = {
    q1: 'Yes',
    q2: '  420 ppm  ',
    q3: undefined,
  };

  assert.equal(
    formatChecklistSubmission(tasks, answers),
    '(Did you verify the feed valve is fully open? : Yes // end of q1)\n(If flow is still weak, enter your TDS reading. : 420 ppm // end of q2)',
  );

  assert.equal(
    formatChecklistDisplay(tasks, answers),
    '- **Did you verify the feed valve is fully open?** Yes\n- **If flow is still weak, enter your TDS reading.** 420 ppm',
  );
});
