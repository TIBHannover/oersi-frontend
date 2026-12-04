import React, {useCallback, useEffect, useMemo, useState} from "react"
import {BrowserRouter} from "react-router"
import prepareSearchConfiguration from "./config/SearchConfiguration"
import {
  getSearchkitClient,
  getSearchkitRouting,
} from "./config/SearchkitConfiguration"
import {SearchIndexFrontendConfigContext} from "./helpers/use-context"
import {InstantSearch} from "react-instantsearch"

import {concatPaths} from "./helpers/helpers"

const FILTER_SIDEBAR_WIDTH_STORAGE_KEY = "td-filter-sidebar-width"
const FILTER_SIDEBAR_MIN_WIDTH = 280
const FILTER_SIDEBAR_MAX_WIDTH = 640

function clampFilterSidebarWidth(width) {
  const parsedWidth = Number(width)
  if (!Number.isFinite(parsedWidth)) {
    return FILTER_SIDEBAR_MIN_WIDTH
  }
  return Math.min(
    FILTER_SIDEBAR_MAX_WIDTH,
    Math.max(FILTER_SIDEBAR_MIN_WIDTH, parsedWidth)
  )
}

const useMediaQuery = (query) => {
  const [matches, setMatches] = useState(
    typeof window !== "undefined" ? window?.matchMedia(query).matches : false
  )

  useEffect(() => {
    if (typeof window === "undefined") {
      return
    }

    const mediaQueryList = window.matchMedia(query)
    const onMediaQueryChange = (event) => {
      setMatches(event.matches)
    }

    setMatches(mediaQueryList.matches)
    mediaQueryList.addEventListener?.("change", onMediaQueryChange)
    return () => {
      mediaQueryList.removeEventListener?.("change", onMediaQueryChange)
    }
  }, [query])

  return matches
}

const Configuration = (props) => {
  const {BACKEND_API, ELASTIC_SEARCH_INDEX_NAME, GENERAL_CONFIGURATION, ROUTES} =
    window["runTimeConfig"]

  function returnRender() {
    if (
      BACKEND_API?.BASE_URL &&
      BACKEND_API?.PATH_SEARCH &&
      ELASTIC_SEARCH_INDEX_NAME
    ) {
      return (
        <BrowserRouter basename={GENERAL_CONFIGURATION.PUBLIC_BASE_PATH}>
          <RouterBasedConfig
            BACKEND_RESOURCE_DETAILS_URL={
              BACKEND_API.BASE_URL + BACKEND_API.PATH_RESOURCE_DETAILS_BASE
            }
            BACKEND_SEARCH_API_URL={BACKEND_API.BASE_URL + BACKEND_API.PATH_SEARCH}
            ELASTIC_SEARCH_INDEX_NAME={ELASTIC_SEARCH_INDEX_NAME}
            GENERAL_CONFIGURATION={GENERAL_CONFIGURATION}
            ROUTES={ROUTES}
          >
            {props.children}
          </RouterBasedConfig>
        </BrowserRouter>
      )
    } else {
      return <div>App configuration is missing! Please check the config-file.</div>
    }
  }

  return returnRender()
}

// config that needs router hooks
const RouterBasedConfig = (props) => {
  const {
    BACKEND_RESOURCE_DETAILS_URL,
    BACKEND_SEARCH_API_URL,
    ELASTIC_SEARCH_INDEX_NAME,
    GENERAL_CONFIGURATION,
    ROUTES,
  } = props
  const trackTotalHits = GENERAL_CONFIGURATION.TRACK_TOTAL_HITS
    ? GENERAL_CONFIGURATION.TRACK_TOTAL_HITS
    : true
  const prefersDarkMode = useMediaQuery("(prefers-color-scheme: dark)")
  const isMobileViewport = useMediaQuery("(max-width: 768px)")
  const changeThemeColorMode = useCallback(
    (mode) => {
      const newMode =
        "dark" === mode || (mode === "auto" && prefersDarkMode) ? "dark" : "light"
      document.documentElement.setAttribute("data-bs-theme", newMode)
    },
    [prefersDarkMode]
  )
  const [colorMode, setColorMode] = useState(initializeColorMode())
  const isDarkMode =
    "dark" === colorMode || (colorMode === "auto" && prefersDarkMode)
  const [isFilterViewOpen, setFilterViewOpen] = React.useState(!isMobileViewport)
  const [filterSidebarWidth, setFilterSidebarWidth] = React.useState(() => {
    const storedWidth = localStorage?.getItem(FILTER_SIDEBAR_WIDTH_STORAGE_KEY)
    if (!storedWidth) {
      return FILTER_SIDEBAR_MIN_WIDTH
    }
    return clampFilterSidebarWidth(storedWidth)
  })
  const searchConfiguration = useMemo(
    () => prepareSearchConfiguration(GENERAL_CONFIGURATION),
    [GENERAL_CONFIGURATION]
  )

  function initializeColorMode() {
    let mode
    if (!GENERAL_CONFIGURATION.FEATURES?.DARK_MODE) {
      mode = "light"
    } else {
      const storedColorTheme = localStorage?.getItem("td-color-theme")
      if (storedColorTheme) {
        mode = storedColorTheme
      } else {
        mode = "auto"
      }
    }
    changeThemeColorMode(mode)
    return mode
  }

  const frontendConfig = useMemo(() => {
    function storeColorMode(mode) {
      localStorage?.setItem("td-color-theme", mode)
      setColorMode(mode)
    }
    function updateFilterSidebarWidth(width) {
      const newWidth = clampFilterSidebarWidth(width)
      setFilterSidebarWidth(newWidth)
      localStorage?.setItem(FILTER_SIDEBAR_WIDTH_STORAGE_KEY, String(newWidth))
    }
    return {
      ...{
        colorMode: colorMode,
        isDarkMode: isDarkMode,
        onChangeColorMode: (mode) => {
          storeColorMode(mode)
          changeThemeColorMode(mode)
        },
        isFilterViewOpen: isFilterViewOpen,
        isDesktopViewport: !isMobileViewport,
        onCloseFilterView: () => setFilterViewOpen(false),
        onToggleFilterViewOpen: () => setFilterViewOpen((prev) => !prev),
        filterSidebarWidth: filterSidebarWidth,
        filterSidebarMinWidth: FILTER_SIDEBAR_MIN_WIDTH,
        filterSidebarMaxWidth: FILTER_SIDEBAR_MAX_WIDTH,
        onChangeFilterSidebarWidth: updateFilterSidebarWidth,
      },
      ...GENERAL_CONFIGURATION,
      searchConfiguration: searchConfiguration,
      routes: ROUTES,
      backend: {
        detailsBaseUrl: BACKEND_RESOURCE_DETAILS_URL,
        searchApiUrl: BACKEND_SEARCH_API_URL,
        metadataIndexName: ELASTIC_SEARCH_INDEX_NAME,
      },
    }
  }, [
    GENERAL_CONFIGURATION,
    ROUTES,
    BACKEND_RESOURCE_DETAILS_URL,
    colorMode,
    changeThemeColorMode,
    isDarkMode,
    isMobileViewport,
    isFilterViewOpen,
    filterSidebarWidth,
    searchConfiguration,
    BACKEND_SEARCH_API_URL,
    ELASTIC_SEARCH_INDEX_NAME,
  ])

  const searchClient = useMemo(
    () =>
      getSearchkitClient(
        BACKEND_SEARCH_API_URL,
        searchConfiguration,
        trackTotalHits
      ),
    [BACKEND_SEARCH_API_URL, searchConfiguration, trackTotalHits]
  )
  const searchkitRouting = useMemo(
    () =>
      getSearchkitRouting(
        ELASTIC_SEARCH_INDEX_NAME,
        searchConfiguration,
        frontendConfig.NR_OF_RESULT_PER_PAGE
      ),
    [
      ELASTIC_SEARCH_INDEX_NAME,
      frontendConfig.NR_OF_RESULT_PER_PAGE,
      searchConfiguration,
    ]
  )

  return (
    <>
      <link
        rel="stylesheet"
        href={concatPaths(
          GENERAL_CONFIGURATION.PUBLIC_BASE_PATH,
          "/css/style-override.css"
        )}
      />
      <SearchIndexFrontendConfigContext.Provider value={frontendConfig}>
        <InstantSearch
          indexName={ELASTIC_SEARCH_INDEX_NAME}
          routing={searchkitRouting} // https://www.algolia.com/doc/guides/building-search-ui/going-further/routing-urls/react/#rewriting-urls-manually
          searchClient={searchClient}
          future={{
            preserveSharedStateOnUnmount: true,
          }}
        >
          {props.children}
        </InstantSearch>
      </SearchIndexFrontendConfigContext.Provider>
    </>
  )
}

export default Configuration
