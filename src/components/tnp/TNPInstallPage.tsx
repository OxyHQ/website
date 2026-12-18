import { useState } from 'react';
import { Link } from '../../lib/navigation';
import PageSection from '../layout/PageSection';
import Button from '../ui/Button';
import FaqSection from '../sections/FaqSection';

const systems = [
  {
    name: 'macOS',
    text: 'Choose the macOS release for Apple silicon or Intel. The local service uses a resolver entry for .ox on your Mac.',
  },
  {
    name: 'Linux',
    text: 'Choose the Linux release for x64 or ARM64. Follow the instructions for your distribution’s DNS service to route .ox queries to TNP.',
  },
  {
    name: 'Windows',
    text: 'Choose the Windows x64 release. TNP uses a Windows name resolution policy for .ox addresses.',
  },
];

export default function TNPInstallContent() {
  const [platform, setPlatform] = useState(systems[0]);
  return (
    <>
      <PageSection innerClassName="grid items-center gap-12 lg:grid-cols-2">
        <div>
          <Link to="/tnp" className="oxy-link text-primary">
            The Network Protocol
          </Link>
          <h1 className="oxy-display mt-5">Install TNP</h1>
          <p className="oxy-copy mt-(--oxy-heading-gap) text-muted-foreground">
            Use .ox addresses in your browser and other apps on this computer.
          </p>
        </div>
        <div className="rounded-[2rem] bg-surface p-6 sm:p-10">
          <h2 className="text-heading-responsive-sm">Choose your system</h2>
          <fieldset className="my-6 flex flex-wrap gap-2" aria-label="Operating system">
            {systems.map((system) => (
              <button
                type="button"
                key={system.name}
                aria-pressed={platform === system}
                className="min-h-11 rounded-full bg-card px-4 font-medium hover:underline focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                onClick={() => setPlatform(system)}
              >
                {system.name}
              </button>
            ))}
          </fieldset>
          <p aria-live="polite" className="mb-4 text-lg">
            {platform.text}
          </p>
          <p className="mb-8 leading-relaxed text-muted-foreground">
            Verify the checksum and signature before running the installer. Setup requires
            permission to update your device’s DNS configuration.
          </p>
          <Button href="https://tnp.network/install" responsive>
            Open the installation guide
          </Button>
        </div>
      </PageSection>
      <FaqSection
        title="After installation"
        className="bg-surface"
        items={[
          {
            question: 'How do I check the setup?',
            answer: (
              <>
                Run <code>tnp status</code> in your terminal to check the resolver. Open an existing
                .ox address on the same device.
              </>
            ),
          },
          {
            question: 'What happens to public websites?',
            answer:
              'By default, your usual DNS provider still handles public names. Setting up the resolver does not enable a VPN.',
          },
          {
            question: 'How do I remove TNP?',
            answer: (
              <>
                Run <code>tnp uninstall</code> to remove the service and restore DNS settings. See
                the{' '}
                <Link to="/developers/docs/tnp/sdk" className="underline">
                  client documentation
                </Link>{' '}
                for details.
              </>
            ),
          },
        ]}
      />
    </>
  );
}
