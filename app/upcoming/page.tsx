import Link from "next/link";
import { connection } from "next/server";
import { getPets } from "../data";
import EventList from "../event-list";
export default async function Upcoming() {
  await connection();
  return (
    <>
      <Link className="back" href="/">
        ← Главная
      </Link>
      <h1>Ближайшие события</h1>
      <EventList pets={await getPets()} from="upcoming" />
    </>
  );
}
