'use client';

import { HomePageView } from '../components/home-page-view';
import { useHomePage } from '../hooks/use-home-page';

export default function Home() {
  const page = useHomePage();
  return <HomePageView {...page} />;
}
