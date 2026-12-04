'use strict';
const STATUS_LABELS = {
  draft: 'Draft', in_progress: 'In Progress', ready_for_review: 'Ready for Review', under_review: 'Under Review',
  correction_required: 'Correction Required', resubmitted: 'Resubmitted', completed: 'Completed', amended: 'Amended',
};
// "Not Started" is derived (no filing record yet for the period).
const TRANSITIONS = {
  draft: ['in_progress', 'ready_for_review'],
  in_progress: ['draft', 'ready_for_review'],
  ready_for_review: ['under_review', 'correction_required', 'in_progress'],
  under_review: ['completed', 'correction_required'],
  correction_required: ['resubmitted', 'in_progress'],
  resubmitted: ['under_review', 'correction_required'],
  completed: [],   // locked; changes only through a traceable amendment revision
  amended: [],     // superseded by a later completed revision
};
const EDITABLE = ['draft', 'in_progress', 'correction_required'];
const canTransition = (from, to) => (TRANSITIONS[from] || []).includes(to);
module.exports = { STATUS_LABELS, TRANSITIONS, EDITABLE, canTransition };
