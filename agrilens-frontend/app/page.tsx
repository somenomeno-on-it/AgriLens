import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownRight, ArrowRight, ClipboardCheck, MapPin, ShieldCheck, ShoppingBasket, Sprout,
} from "lucide-react";
import { LandingAccountLink } from "@/components/LandingAccountLink";
import styles from "./overview.module.css";

export const metadata: Metadata = {
  title: "AgriLens | A clearer view of Bangladesh’s harvest",
  description: "Discover verified produce, explore agricultural activity by region, and see how AgriLens connects farmers, buyers, and local verification agents across Bangladesh.",
};

const roles = [
  {
    title: "Farmers",
    text: "Register farms, list upcoming harvests, and manage stock and customer orders in one place.",
    icon: Sprout,
  },
  {
    title: "Customers",
    text: "Compare approved produce by region, price, and grade. Place an order and follow its delivery.",
    icon: ShoppingBasket,
  },
  {
    title: "Local agents",
    text: "Review listings in assigned regions, grade produce, and flag submissions that need attention.",
    icon: ClipboardCheck,
  },
  {
    title: "Administrators",
    text: "Assign agents to regions, monitor activity, moderate listings, and respond to farmer complaints.",
    icon: ShieldCheck,
  },
];

const steps = [
  ["A farmer lists a crop", "Farmers add harvest dates, available quantities, prices, and photos to their listings."],
  ["A local agent reviews it", "Agents review listings from their assigned district and upazila, then approve or reject them with feedback."],
  ["Buyers discover approved produce", "Customers can browse listings and place orders. Anyone can use the public map to explore regional crop activity."],
];

export default function Home() {
  return (
    <div className={styles.overview}>
      <header className={styles.header}>
        <div className={styles.navbar}>
          <Link href="/" className={styles.brand}>
            <span className={styles.brandMark}><Sprout size={21} aria-hidden="true" /></span>
            AgriLens
          </Link>
          <nav className={styles.navigation} aria-label="Overview navigation">
            <a href="#how-it-works">How it works</a>
            <a href="#who-uses-it">Who uses it</a>
            <Link href="/marketplace">Marketplace</Link>
          </nav>
          <LandingAccountLink className={styles.account} />
        </div>
      </header>

      <section className={styles.hero} aria-labelledby="overview-title">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}><span /> Agriculture in Bangladesh</p>
          <h1 id="overview-title">A clearer view of <em>the harvest.</em></h1>
          <p className={styles.intro}>
            AgriLens brings farm listings, local verification, and a public crop map together
            so farmers and buyers can see what is growing, where it comes from, and what is available.
          </p>
          <div className={styles.actions}>
            <Link className={styles.primary} href="/guest/map">Explore the crop map <ArrowRight size={17} aria-hidden="true" /></Link>
            <Link className={styles.secondary} href="/marketplace">Browse produce <ArrowDownRight size={17} aria-hidden="true" /></Link>
          </div>
        </div>
        <figure className={styles.heroVisual}>
          <Image
            src="/bangladesh-rice-fields.jpg"
            alt="Aerial view of rice fields and the paths between them in Bangladesh"
            fill
            unoptimized
            preload
            sizes="(max-width: 760px) 92vw, 52vw"
            className={styles.heroImage}
          />
          <figcaption className={styles.photoCaption}>
            <MapPin size={17} aria-hidden="true" /> Rice-growing landscape, Bangladesh
          </figcaption>
        </figure>
      </section>

      <section id="how-it-works" className={styles.process} aria-labelledby="process-title">
        <div className={styles.sectionInner}>
          <div className={styles.sectionHeading}>
            <h2 id="process-title">From farm to marketplace</h2>
            <p>Each listing follows the same path before it reaches buyers.</p>
          </div>
          <ol className={styles.steps}>
            {steps.map(([title, text], index) => (
              <li key={title}>
                <span aria-hidden="true" className={styles.stepNumber}>0{index + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="who-uses-it" className={styles.roles} aria-labelledby="roles-title">
        <div className={styles.sectionHeading}>
          <h2 id="roles-title">Who uses AgriLens</h2>
          <p>Guests can explore the map and browse listings. Accounts unlock tools for each role.</p>
        </div>
        <div className={styles.roleGrid}>
          {roles.map(({ title, text, icon: Icon }) => (
            <article key={title} className={styles.roleCard}>
              <span className={styles.roleIcon}><Icon size={23} aria-hidden="true" /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.join} aria-labelledby="join-title">
        <div>
          <h2 id="join-title">Get started with AgriLens</h2>
          <p>Create an account to list produce, review crops, or place an order.</p>
        </div>
        <LandingAccountLink className={styles.joinLink} signup />
      </section>

      <footer className={styles.footer}>
        <Link href="/" className={styles.brand}><Sprout size={20} aria-hidden="true" /> AgriLens</Link>
        <nav aria-label="Footer navigation">
          <Link href="/guest/map">Crop map</Link>
          <Link href="/marketplace">Marketplace</Link>
          <LandingAccountLink />
        </nav>
      </footer>
    </div>
  );
}
