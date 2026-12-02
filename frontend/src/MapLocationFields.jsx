import { useEffect, useId, useMemo, useRef, useState } from "react";
import campusPlaces from "./data/campus-places.json";
import { createPlaceSearch } from "./placeSearch.mjs";
import { Field } from "./ui.jsx";

const searchPlaces = createPlaceSearch(campusPlaces);

function matchingPlace(value, venueField) {
  if (value.lat === "" || value.lng === "") return null;
  const matches = campusPlaces.filter((place) =>
    Math.abs(place.lat - Number(value.lat)) < 1e-9 && Math.abs(place.lng - Number(value.lng)) < 1e-9);
  const name = String(value[venueField] || value.name || "").trim().toLowerCase();
  const named = matches.find((place) => place.name.toLowerCase() === name ||
    (place.short && place.short.toLowerCase() === name));
  return named || (matches.length === 1 ? matches[0] : null);
}

/** Search is local; only choosing a suggestion changes saved coordinates. */
export default function MapLocationFields({ value, setValue, venueField }) {
  const id = useId();
  const input = useRef(null);
  const list = useRef(null);
  const [selected, setSelected] = useState(() => matchingPlace(value, venueField));
  const [query, setQuery] = useState(() => selected?.name || "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const results = useMemo(() => searchPlaces(query), [query]);
  const expanded = open && Boolean(query.trim());

  useEffect(() => {
    if (expanded && active >= 0) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, expanded]);

  const choose = (place) => {
    setSelected(place);
    setQuery(place.name);
    setActive(-1);
    setValue((current) => ({ ...current, lat: String(place.lat), lng: String(place.lng),
      ...(venueField ? { [venueField]: place.name } : {}),
    }));
    input.current?.focus();
    setOpen(false);
  };
  const manual = () => { setSelected(null); setQuery(""); setOpen(false); setActive(-1); };
  const setCoordinate = (key) => (event) => {
    manual();
    const coordinate = event.target.value;
    setValue((current) => ({ ...current, [key]: coordinate }));
  };
  const onKeyDown = (event) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => results.length ?
        (!expanded || current < 0 ? (direction > 0 ? 0 : results.length - 1)
          : (current + direction + results.length) % results.length) : -1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (expanded && results.length) choose(results[active >= 0 ? active : 0]);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      setActive(-1);
    } else if (event.key === "Tab") {
      setOpen(false);
      setActive(-1);
    }
  };

  return (
    <>
      <div className="field field-full place-search" onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) { setOpen(false); setActive(-1); }
      }}>
        <label className="field-label" htmlFor={`${id}-search`}>Search map places</label>
        <div className="place-search-input">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></svg>
          <input ref={input} id={`${id}-search`} type="text" role="combobox"
            value={query} autoComplete="off" spellCheck={false} maxLength={100}
            aria-autocomplete="list" aria-expanded={expanded}
            aria-controls={expanded ? `${id}-results` : undefined}
            aria-activedescendant={expanded && active >= 0 ? `${id}-option-${active}` : undefined}
            aria-describedby={`${id}-hint ${id}-selection`}
            placeholder="Try Hostel 21, H21, VMCC or Gymkhana…"
            onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
            onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(-1); }} />
          {query && <button type="button" className="place-search-clear" aria-label="Clear place search"
            onClick={() => { setQuery(""); setActive(-1); input.current?.focus(); }}>×</button>}
        </div>
        {expanded && <div className="place-search-panel">
          {results.length > 0 ? <>
            <div className="place-search-caption">Best matches <span>↑ ↓ to navigate · Enter to select</span></div>
            <ul ref={list} id={`${id}-results`} role="listbox" aria-label="Matching map places">
              {results.map((place, index) => <li key={place.id} role="presentation">
                <button type="button" role="option" id={`${id}-option-${index}`} tabIndex={-1}
                  aria-selected={index === active} className="place-search-option"
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActive(index)} onClick={() => choose(place)}>
                  <span className="place-search-pin" aria-hidden="true">↗</span>
                  <span><strong>{place.name}</strong><small>
                    {place.short ? `${place.short} · ` : ""}{place.id.startsWith("food:") ? "Food & services" : "Campus place"}
                  </small></span>
                  {selected?.id === place.id && <span className="place-search-selected">Selected</span>}
                </button>
              </li>)}
            </ul>
          </> : <>
            <ul id={`${id}-results`} role="listbox" aria-label="Matching map places" style={{ padding: 0 }} />
            <div className="place-search-empty" role="status">No places found. Try a shorter name or enter coordinates below.</div>
          </>}
        </div>}
        <span className="field-hint" id={`${id}-hint`}>Search {campusPlaces.length} marked places by name or abbreviation, including small spelling mistakes.</span>
        <div id={`${id}-selection`} className="place-search-status" role="status">
          {selected ? <><span>Selected: <strong>{selected.name}</strong></span>
            <button type="button" className="btn btn-small" onClick={manual}>Use manual coordinates</button></>
            : <span className="field-hint">Select a suggestion to fill {venueField ? "the venue and coordinates" : "coordinates"}, or enter coordinates below.</span>}
        </div>
      </div>
      <Field label="Latitude">
        <input type="number" step="any" min="-90" max="90" value={value.lat}
          onChange={setCoordinate("lat")} required />
      </Field>
      <Field label="Longitude">
        <input type="number" step="any" min="-180" max="180" value={value.lng}
          onChange={setCoordinate("lng")} required />
      </Field>
    </>
  );
}
