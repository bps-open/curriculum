import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect, it} from 'vitest';
import {Button, Collapsible, CollapsibleContent, CollapsibleTrigger, Popover, PopoverContent, PopoverTrigger, PopoverClose} from './index';

it('opens a popover by keyboard, contains focus, dismisses with Escape and restores focus', async () => {
  const user = userEvent.setup();
  render(<Popover><PopoverTrigger asChild><Button>Settings</Button></PopoverTrigger>
    <PopoverContent aria-label="Settings"><PopoverClose asChild><Button>Done</Button></PopoverClose></PopoverContent></Popover>);
  await user.tab(); await user.keyboard('{Enter}');
  expect(screen.getByRole('dialog', {name: 'Settings'})).toBeVisible();
  expect(screen.getByRole('button', {name: 'Done'})).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', {name: 'Settings'})).toHaveFocus();
});

it('keeps collapsed actions out of the focus order until expanded', async () => {
  const user = userEvent.setup();
  render(<Collapsible><CollapsibleTrigger asChild><Button>More</Button></CollapsibleTrigger>
    <CollapsibleContent><Button>Import</Button></CollapsibleContent></Collapsible>);
  expect(screen.queryByRole('button', {name: 'Import'})).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: 'More'}));
  expect(screen.getByRole('button', {name: 'More'})).toHaveAttribute('aria-expanded', 'true');
  await user.tab();
  expect(screen.getByRole('button', {name: 'Import'})).toHaveFocus();
});
