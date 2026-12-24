import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LinkedInButton } from './LinkedInButton';

afterEach(cleanup);

describe('LinkedInButton signup validation', () => {
  it('requires Terms acceptance before redirecting to signup', () => {
    const onTermsRequired = vi.fn();
    render(
      <LinkedInButton
        mode="signup"
        profileState="Maharashtra"
        onTermsRequired={onTermsRequired}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Continue with LinkedIn' }));

    expect(onTermsRequired).toHaveBeenCalledOnce();
  });

  it('requires a state before redirecting to signup', () => {
    const onStateRequired = vi.fn();
    render(
      <LinkedInButton
        mode="signup"
        termsAccepted
        onStateRequired={onStateRequired}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Continue with LinkedIn' }));

    expect(onStateRequired).toHaveBeenCalledOnce();
  });
});
