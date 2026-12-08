import React, {useCallback, useEffect, useRef, useState} from "react"
import {useTranslation} from "react-i18next"
import Col from "react-bootstrap/Col"
import Row from "react-bootstrap/Row"
import {Helmet} from "react-helmet"
import {useLocation} from "react-router"

import {SearchIndexFrontendConfigContext} from "../helpers/use-context"
import Filters from "../components/Filters"
import ResultStats from "../components/ResultStats"
import SearchResultList from "../components/SearchResultList"
import SelectedFilters from "../components/SelectedFilters"
import {concatPaths} from "../helpers/helpers"

const Search = () => {
  const {t} = useTranslation()
  const frontendConfig = React.useContext(SearchIndexFrontendConfigContext)
  const location = useLocation()
  const isSearchView = location.pathname === frontendConfig.routes.SEARCH
  const isDesktopViewport =
    frontendConfig.isDesktopViewport ??
    (typeof window !== "undefined" &&
      window.matchMedia?.("(min-width: 768px)").matches)
  const searchUrl = concatPaths(
    frontendConfig.PUBLIC_URL,
    frontendConfig.routes.SEARCH
  ).replace(/\/$/, "")
  const sidebarRef = useRef(null)
  const [isResizingFilterSidebar, setIsResizingFilterSidebar] = useState(false)
  const [searchJsonLd, setSearchJsonLd] = useState(null)
  const filterSidebarWidth =
    frontendConfig.filterSidebarWidth ?? frontendConfig.filterSidebarMinWidth ?? 280
  const filterSidebarStyle =
    isDesktopViewport &&
    frontendConfig.isFilterViewOpen &&
    frontendConfig.filterSidebarWidth != null
      ? {
          width: `${filterSidebarWidth}px`,
          flex: `0 0 ${filterSidebarWidth}px`,
        }
      : undefined
  const defaultSearchJsonLd = JSON.stringify(
    {
      "@context": "https://schema.org/",
      "@type": "WebSite",
      name: t("META.TITLE"),
      description: t("META.DESCRIPTION"),
      url: searchUrl,
      potentialAction: {
        "@type": "SearchAction",
        target: searchUrl + "/?search=%22{search_term_string}%22",
        "query-input": "name=search_term_string",
      },
    },
    null,
    2
  )

  useEffect(() => {
    if (isSearchView) {
      setSearchJsonLd(defaultSearchJsonLd)
    } else {
      setSearchJsonLd(null)
    }
  }, [isSearchView, defaultSearchJsonLd])

  const stopResizing = useCallback(() => {
    setIsResizingFilterSidebar(false)
  }, [])

  const updateSidebarWidth = useCallback(
    (clientX) => {
      if (!frontendConfig.onChangeFilterSidebarWidth) {
        return
      }
      const sidebarLeft = sidebarRef.current?.getBoundingClientRect()?.left ?? 0
      frontendConfig.onChangeFilterSidebarWidth(clientX - sidebarLeft)
    },
    [frontendConfig]
  )

  useEffect(() => {
    if (!isResizingFilterSidebar) {
      return
    }

    function onPointerMove(event) {
      updateSidebarWidth(event.clientX)
    }

    window.addEventListener("pointermove", onPointerMove)
    window.addEventListener("pointerup", stopResizing)

    return () => {
      window.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("pointerup", stopResizing)
    }
  }, [isResizingFilterSidebar, stopResizing, updateSidebarWidth])

  function onResizeHandlePointerDown(event) {
    if (event.button !== 0 || !isDesktopViewport) {
      return
    }
    event.preventDefault()
    setIsResizingFilterSidebar(true)
  }

  function onResizeHandleKeyDown(event) {
    if (!frontendConfig.onChangeFilterSidebarWidth) {
      return
    }
    const keyToDelta = {
      ArrowLeft: -16,
      ArrowRight: 16,
    }
    const delta = keyToDelta[event.key]
    if (!delta) {
      return
    }
    event.preventDefault()
    const measuredSidebarWidth = sidebarRef.current?.getBoundingClientRect()?.width
    const currentSidebarWidth =
      typeof measuredSidebarWidth === "number" && measuredSidebarWidth > 0
        ? measuredSidebarWidth
        : filterSidebarWidth
    frontendConfig.onChangeFilterSidebarWidth(currentSidebarWidth + delta)
  }

  return (
    <>
      <Helmet>
        {searchJsonLd != null && (
          <script type="application/ld+json">{searchJsonLd}</script>
        )}
      </Helmet>
      <Row className="g-0">
        <Col
          ref={sidebarRef}
          className={
            "filter-sidebar z-1 p-0 bg-body" +
            (frontendConfig.filterSidebarWidth == null
              ? " filter-sidebar-default-width"
              : "") +
            (frontendConfig.isFilterViewOpen ? "" : " closed") +
            (isResizingFilterSidebar ? " resizing" : "")
          }
          style={filterSidebarStyle}
          xs={12}
          md={3}
          xxl={2}
        >
          <Filters />
        </Col>
        {isDesktopViewport && frontendConfig.isFilterViewOpen && (
          <button
            type="button"
            className="filter-sidebar-resize-handle"
            aria-label="resize filter sidebar"
            onPointerDown={onResizeHandlePointerDown}
            onKeyDown={onResizeHandleKeyDown}
          />
        )}
        <Col aria-label="results" className="search-results-column px-3 py-3">
          <ResultStats textClasses="h6 mx-2" />
          <SelectedFilters />
          <SearchResultList />
        </Col>
      </Row>
    </>
  )
}

export default Search
