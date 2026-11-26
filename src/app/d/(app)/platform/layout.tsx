// The page is a client component, so its title is set here (absolute, as
// the template is set again for the pages below).
export const metadata = {
  title: {
    absolute: 'All stores · Store Builder',
    template: '%s · Store Builder',
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
