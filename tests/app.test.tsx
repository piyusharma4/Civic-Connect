// @vitest-environment jsdom
/** Walks the main screens the way a person would, with reports kept on the device. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { StoreProvider } from '../src/lib/store';

afterEach(cleanup);

const click = (name: RegExp) => fireEvent.click(screen.getAllByRole('button', { name })[0]);
const type = (placeholder: RegExp, value: string) =>
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });

describe('the app', () => {
  it('takes a problem from report to official complaint to confirmed fix', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(
      <StoreProvider connect={null}>
        <App />
      </StoreProvider>,
    );

    await screen.findByPlaceholderText(/neighbours will see/);
    type(/neighbours will see/, 'Asha');
    type(/e\.g\. 62/, '62');
    click(/Get started/);
    await screen.findByText(/Namaste, Asha/);
    expect(screen.getByText(/Reports stay on this phone/)).toBeTruthy();

    click(/Report a problem/);
    click(/Continue without photo/);
    click(/Road & pothole/);
    type(/Details: since when/, 'Deep pothole for two weeks');
    click(/Next/);
    click(/Save report/);
    await screen.findByText('Report saved');
    click(/Send it officially/);

    await screen.findByText('Official complaint');
    click(/Open WhatsApp/);
    const url = String(open.mock.calls[0][0]);
    expect(url.startsWith('https://wa.me/919205559204?text=')).toBe(true);
    const message = decodeURIComponent(url.split('text=')[1]);
    expect(message).toContain('Deep pothole for two weeks');
    expect(message).toContain('Sector 62');
    expect(message).not.toContain('localhost');

    type(/Complaint number/, 'NA-42');
    click(/I have sent it/);
    await screen.findByText(/No\. NA-42/);
    expect(screen.getByText(/follow up after/)).toBeTruthy();

    click(/Show that it is fixed/);
    // A fix needs a photo, so the button stays off until there is one.
    expect((screen.getByRole('button', { name: /Submit for confirmation/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('switches to Hindi', async () => {
    render(
      <StoreProvider connect={null}>
        <App />
      </StoreProvider>,
    );
    await screen.findByPlaceholderText(/neighbours will see/);
    click(/हिंदी/);
    expect(screen.getByText('आपका सेक्टर। आपकी आवाज़।')).toBeTruthy();
  });
});
