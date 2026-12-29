export function action(page, label) {
  if (label === 'Share') return page.getByRole('button', { name: /^Share( a copy)?$/ });
  if (label === 'Board menu') return page.getByRole('button', { name: 'Foldot board menu', exact: true });
  if (
    [
      'Pages',
      'Actual size',
      'Decision flow',
      'Project board',
      'Team retrospective',
      'Trip prototype',
    ].includes(label)
  ) {
    return page.getByRole('button', { name: new RegExp('^' + label + ' ') });
  }
  const match = { name: label, exact: true };
  return page
    .getByRole('button', match)
    .or(page.getByRole('menuitem', match))
    .or(page.getByRole('menuitemcheckbox', match));
}
