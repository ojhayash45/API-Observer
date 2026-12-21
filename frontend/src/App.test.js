import { render, screen } from '@testing-library/react';
import App from './App';

test('renders the project overview and primary navigation', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: /understand every request\. see every service\./i })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /log in/i })).toHaveAttribute('href', '/login');
  expect(screen.getByRole('link', { name: /register/i })).toHaveAttribute('href', '/register');
  expect(screen.getByRole('heading', { name: /a clearer workflow for your apis\./i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /less guesswork\. more understanding\./i })).toBeInTheDocument();
});
