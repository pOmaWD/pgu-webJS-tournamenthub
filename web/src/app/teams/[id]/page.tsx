import TeamView from '@/components/TeamView';

export default async function TeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TeamView id={id} />;
}
