import MachineryHubShell from "./MachineryHubLayout";

/**
 * Wraps a lazy-loaded machinery page inside its tabbed hub shell so all
 * existing deep-link URLs, permissions, and code-splitting stay intact.
 */
export function withMachineryHub(hubKey, PageComponent) {
  function MachineryHubPage(props) {
    return (
      <MachineryHubShell hubKey={hubKey}>
        <PageComponent {...props} />
      </MachineryHubShell>
    );
  }
  MachineryHubPage.displayName = `MachineryHub(${hubKey})`;
  return MachineryHubPage;
}
