/**
 * Gives this repository access to the Management API. It writes to Logto's database because the API
 * that creates an access needs one itself: the only other way is by hand, in the console.
 *
 * Written for psql, which scripts/create-logto-credentials.mjs uses: `:'name'` is a variable.
 */
export const ACCESS_SQL = `
insert into applications (tenant_id, id, name, secret, description, type, oidc_client_metadata)
values ('default', :'app', 'Coreloom provisioning', :'internal',
  'Applies the settings of the coreloom-auth repository.', 'MachineToMachine',
  '{"redirectUris":[],"postLogoutRedirectUris":[]}')
on conflict (id) do nothing;

insert into application_secrets (tenant_id, application_id, name, value)
values ('default', :'app', 'Default secret', :'secret')
on conflict (tenant_id, application_id, name) do update set value = excluded.value;

insert into applications_roles (tenant_id, id, application_id, role_id)
values ('default', :'app', :'app', (
  select id from roles where tenant_id = 'default' and name = 'Logto Management API access'
))
on conflict do nothing;
`
