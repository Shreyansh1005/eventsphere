import React from 'react';
import { useEventContext } from '../context/EventContext';
import { Filter, Search, MapPin, Calendar } from 'lucide-react';
import { AnimatedSection, AnimatedItem } from './ui/AnimatedSection';

const CATEGORIES = ['All', 'Technology', 'Music', 'Business', 'Workshops', 'Food & Drink', 'Art & Culture'];

export const SearchBar = () => {
  const {
    searchQuery, setSearchQuery,
    selectedCategory, setSelectedCategory,
    selectedLocation, setSelectedLocation,
    selectedDate, setSelectedDate,
    filteredEvents,
  } = useEventContext();

  return (
    <section id="search-stage" className="search-stage"><div className="px-4 sm:px-margin-desktop relative z-20 py-6">
      <AnimatedSection>
        <AnimatedItem>
          <div className="max-w-4xl mx-auto card-surface p-1.5 sm:p-2 flex flex-col md:flex-row overflow-hidden">
            <div className="flex-1 flex items-center gap-3 px-4 py-3.5 border-b md:border-b-0 md:border-r border-[var(--stage-glass-border)]">
              <Search className="w-[18px] h-[18px] text-[var(--text-muted)] flex-shrink-0" />
              <div className="flex flex-col w-full min-w-0">
                <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">Looking for</span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Event, topic, or keyword"
                  className="bg-transparent border-none p-0 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] w-full outline-none font-medium"
                />
              </div>
            </div>
            <div className="flex-1 flex items-center gap-3 px-4 py-3.5 border-b md:border-b-0 md:border-r border-[var(--stage-glass-border)]">
              <MapPin className="w-[18px] h-[18px] text-[var(--text-muted)] flex-shrink-0" />
              <div className="flex flex-col w-full min-w-0">
                <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">Location</span>
                <select
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                  className="bg-transparent border-none p-0 text-[13px] text-[var(--text-primary)] font-medium w-full outline-none cursor-pointer appearance-none"
                >
                  <option value="Anywhere">Anywhere</option>
                  <option value="San Francisco, CA">San Francisco, CA</option>
                  <option value="New York, NY">New York, NY</option>
                  <option value="Online">Online / Virtual</option>
                </select>
              </div>
            </div>
            <div className="flex-1 flex items-center gap-3 px-4 py-3.5">
              <Calendar className="w-[18px] h-[18px] text-[var(--text-muted)] flex-shrink-0" />
              <div className="flex flex-col w-full min-w-0">
                <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">When</span>
                <select
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent border-none p-0 text-[13px] text-[var(--text-primary)] font-medium w-full outline-none cursor-pointer appearance-none"
                >
                  <option value="Any Date">Any Date</option>
                  <option value="Today">Today</option>
                  <option value="This Weekend">This Weekend</option>
                  <option value="Next Week">Next Week</option>
                </select>
              </div>
            </div>
            <button
              onClick={() => document.getElementById('event-grid-section')?.scrollIntoView({ behavior: 'smooth' })}
              className="btn-gold m-1.5 px-6 py-3 text-[13px]"
            >
              Find Events
            </button>
          </div>
        </AnimatedItem>

        <AnimatedItem>
          <div id="categories" className="max-w-4xl mx-auto mt-5 flex items-center gap-2 overflow-x-auto pb-1">
            <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5 mr-1 flex-shrink-0">
              <Filter className="w-3.5 h-3.5" /> Filter
            </span>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap transition-all flex-shrink-0 ${
                  selectedCategory === cat
                    ? 'btn-gold scale-[1.03]'
                    : 'pill-surface text-[var(--text-secondary)] hover:text-[var(--gold-1)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </AnimatedItem>

        <div className="max-w-4xl mx-auto mt-2.5 flex justify-between text-[12px] text-[var(--text-secondary)]">
          <span>
            Showing <strong className="text-[var(--text-primary)] tabular-nums">{filteredEvents.length}</strong> events
          </span>
          {(searchQuery || selectedCategory !== 'All' || selectedLocation !== 'Anywhere') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
                setSelectedLocation('Anywhere');
                setSelectedDate('Any Date');
              }}
              className="text-[var(--gold-1)] hover:underline font-semibold"
            >
              Reset filters
            </button>
          )}
        </div>
      </AnimatedSection>
    </div></section>
  );
};
