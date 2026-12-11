/**
 * Card that explains a failed run: the error name, the line, what it means and
 * one hint. The text comes from `errorHelp.ts`, so it is always the same.
 */

import { describeError, type ErrorLanguage } from './errorHelp';

interface ErrorCardProps {
  language: ErrorLanguage;
  name: string | null;
  message: string;
  line: number | null;
}

export function ErrorCard({ language, name, message, line }: ErrorCardProps) {
  const details = describeError(language, name, message);

  return (
    <section className="error-card" role="alert" aria-label="Error explanation">
      <div className="error-card-head">
        <span className="error-card-name">{details.name}</span>
        <span className="error-card-line">{line === null ? 'No line number' : `Line ${line}`}</span>
      </div>
      {details.detail ? <p className="error-card-detail">{details.detail}</p> : null}
      <p className="error-card-text">
        <strong>What it means: </strong>
        {details.meaning}
      </p>
      <p className="error-card-text">
        <strong>Fix: </strong>
        {details.hint}
      </p>
    </section>
  );
}
