import { MenuIcon } from '@oxy.so/bloom/icons/MenuIcon';
import { RiBookmarkFill } from '@oxy.so/bloom/icons/RiBookmarkFill';
import { RiBookmarkLine } from '@oxy.so/bloom/icons/RiBookmarkLine';
import { RiHomeLine } from '@oxy.so/bloom/icons/RiHomeLine';
import { RiInbox2Line } from '@oxy.so/bloom/icons/RiInbox2Line';
import { RiSearchLine } from '@oxy.so/bloom/icons/RiSearchLine';
import { RiUserLine } from '@oxy.so/bloom/icons/RiUserLine';
import { easeInOut, motion, type MotionValue, useTransform } from 'framer-motion';
import { BRAND_MARKS } from '../../data/brand-assets';
import { HOMIIO_LISTINGS } from '../homiio/data';
import './HomiioScreen.css';

const listings = HOMIIO_LISTINGS.filter(
  ({ id }) => id === 'sant-antoni' || id === 'torrent-olla' || id === 'teresa-pamies',
).reverse();
const search = {
  title: 'Find your ethical home',
  categories: ['Long-term', 'Vacation', 'Buy', 'Exchange'],
  area: 'Barcelona',
  filters: 'Any price · Any type',
  price: (amount: number) => `${monthly.format(amount)} / mo`,
};
const navigation = [
  { label: 'Home', icon: RiHomeLine },
  { label: 'Saved', icon: RiBookmarkLine },
  { label: 'Inbox', icon: RiInbox2Line },
  { label: 'Profile', icon: RiUserLine },
];
const monthly = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

/** A read-only search in Barcelona using the Homiio landing's local examples. */
export default function HomiioScreen({ progress }: { progress: MotionValue<number> }) {
  const y = useTransform(progress, [0, 0.78], ['0%', `-${100 / listings.length}%`], {
    ease: easeInOut,
  });
  const saved = useTransform(progress, [0.8, 0.94], [0, 1]);
  const size = useTransform(progress, [0.8, 0.91, 1], [1, 1.16, 1]);

  return (
    <div className="homiio-preview" data-sample-content>
      <img fetchPriority="low" className="homiio-city" src="/images/cities/barcelona.jpg" alt="" />
      <div className="homiio-search">
        <span className="homiio-menu">
          <MenuIcon fill="currentColor" />
        </span>
        <strong>{search.title}</strong>
        <div className="homiio-filters">
          {search.categories.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        <div className="homiio-query">
          <div>
            <b>{search.area}</b>
            <small>{search.filters}</small>
          </div>
          <span>
            <RiSearchLine fill="currentColor" />
          </span>
        </div>
      </div>
      <div className="homiio-results">
        <motion.div className="homiio-listings" style={{ y }}>
          {listings.map((listing, index) => (
            <div key={listing.id} className="homiio-result">
              <img fetchPriority="low" src={listing.imageUrl} alt="" decoding="async" />
              <motion.span style={index === 1 ? { scale: size } : undefined}>
                <RiBookmarkLine fill="currentColor" />
                {index === 1 && (
                  <motion.i style={{ opacity: saved }}>
                    <RiBookmarkFill fill="currentColor" />
                  </motion.i>
                )}
              </motion.span>
              <b>{listing.title}</b>
              <small>{search.price(listing.monthlyAmount)}</small>
            </div>
          ))}
        </motion.div>
      </div>
      <div className="homiio-dock">
        <div>
          {navigation.map(({ label, icon: Icon }) => (
            <span key={label}>
              <Icon fill="currentColor" />
              {label}
            </span>
          ))}
        </div>
        <img src={BRAND_MARKS.gemies} alt="" />
      </div>
    </div>
  );
}
