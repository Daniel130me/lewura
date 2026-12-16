"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useState,
} from "react";

export type SearchMode = "stays" | "services";

export type GuestSelection = {
  adults: number;
  children: number;
  pets: number;
};

export type HomeSearchState = {
  mode: SearchMode;
  location: string;
  checkIn: Date | null;
  checkOut: Date | null;
  guests: GuestSelection;
  submitted: boolean;
};

type HomeSearchContextValue = HomeSearchState & {
  submitSearch: (state: Omit<HomeSearchState, "submitted">) => void;
  clearSearch: () => void;
};

const DEFAULT_STATE: HomeSearchState = {
  mode: "stays",
  location: "",
  checkIn: null,
  checkOut: null,
  guests: { adults: 2, children: 0, pets: 0 },
  submitted: false,
};

const HomeSearchContext = createContext<HomeSearchContextValue | null>(null);

export function HomeSearchProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<HomeSearchState>(DEFAULT_STATE);

  const value = useMemo<HomeSearchContextValue>(
    () => ({
      ...state,
      submitSearch: (nextState) => setState({ ...nextState, submitted: true }),
      clearSearch: () => setState(DEFAULT_STATE),
    }),
    [state],
  );

  return (
    <HomeSearchContext.Provider value={value}>
      {children}
    </HomeSearchContext.Provider>
  );
}

export function useHomeSearch(): HomeSearchContextValue {
  const context = useContext(HomeSearchContext);
  if (!context) {
    throw new Error("useHomeSearch must be used inside HomeSearchProvider");
  }
  return context;
}
