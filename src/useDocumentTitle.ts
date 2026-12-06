import { useEffect } from 'react';

/** Keeps `document.title` in step with the visible route. */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title;
  }, [title]);
}
