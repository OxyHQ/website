import ParticipationShell from '../components/faircoin/participation/ParticipationShell';
import ParticipationForm from '../components/faircoin/participation/ParticipationForm';

export default function FairCoinParticipatePage() {
  return (
    <ParticipationShell page="participate">
      <ParticipationForm />
    </ParticipationShell>
  );
}
