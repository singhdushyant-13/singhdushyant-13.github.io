// Build the same recipient and subject for both the interactive and no-script links.
export function composeLinks(email: string) {
  const to = encodeURIComponent(email);
  const subject = encodeURIComponent('Hello from your portfolio');
  return {
    gmail: `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${subject}`,
    outlook: `https://outlook.office.com/mail/deeplink/compose?to=${to}&subject=${subject}`,
    app: `mailto:${email}?subject=${subject}`,
  };
}
