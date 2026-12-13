export function generateUniqueUser(suffix, template) {
  const [emailPrefix, emailDomain] = template.email.split('@');

  return {
    name: `${template.name || 'Usuario Teste'} ${suffix}`,
    email: `${emailPrefix}_${suffix}@${emailDomain || 'teste.local'}`,
    password: template.password,
  };
}
