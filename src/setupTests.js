// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';

// The lockfile holds two copies of @testing-library/dom. React Testing Library sets up its own;
// user-event uses this one, which also has to let React finish after every event.
import { configure } from '@testing-library/dom';
import { act } from '@testing-library/react';

configure({
  eventWrapper: (dispatch) => {
    let result;
    act(() => {
      result = dispatch();
    });
    return result;
  },
});
