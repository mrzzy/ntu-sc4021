/*
 * SC4021
 * dev.to Scraper
 */

use crate::devto_api::{Article, DevTo};
use crate::searxng::CrawlResult;
use log::{info, warn};
use serde::{Deserialize, Serialize};
use serde_json::{self, value::RawValue};
use std::collections::HashMap;
use std::fs::OpenOptions;
use std::path::Path;
use std::{io, io::Write};

/// Dataset entry in a dataset manifest.
#[derive(Debug, Serialize, Deserialize)]
pub struct DatasetEntry {
    /// Dev.to Article ID
    pub id: u32,
    /// URL of the dev.to Article
    pub url: String,
    /// Direct Query used to find the Article
    pub query: String,
    /// Origin query used to derive the direct query used to find the Article
    pub origin: String,
    /// Scraped JSON content from the dev.to artlce
    pub article: Box<RawValue>,
    /// Scraped JSON comments from the dev.to article.
    pub comments: Vec<Box<RawValue>>,
}

/// Fetches a single article entry and its comments from the dev.to API.
///
/// Fetches article content from the provided crawl result, writes both
/// article and comments (if any) to JSON files, and creates a dataset entry.
///
/// # Arguments
///
/// * `result` - Single crawl result containing URL and query metadata
/// * `api` - DevTo API client
///
/// # Returns
///
/// An `Entry` record for the fetched article
///
/// # Panics
///
/// Panics if writing article or comment files fails.
pub async fn fetch_entry(result: &CrawlResult, api: &DevTo) -> Option<DatasetEntry> {
    let CrawlResult { url, query, origin } = result;
    // fetch article json
    let article_json = match api.article(&url).await {
        Ok(json) => json,
        Err(e) => {
            warn!("Failed to fetch article, skipping: url={} err={}", url, e);
            return None;
        }
    };
    // parse article metadata
    let article = match serde_json::from_str::<Article>(&article_json) {
        Ok(article) => article,
        Err(e) => {
            warn!(
                "Failed to parse article JSON, skipping: url={} err={}",
                url, e
            );
            return None;
        }
    };

    let comments = if article.comments_count > 0 {
        match api.comments(article.id).await {
            Ok(json) => match serde_json::from_str::<Vec<Box<RawValue>>>(&json) {
                Ok(parsed) => parsed,
                Err(e) => {
                    warn!(
                        "Failed to parse comments JSON, skipping comments for article: article_id={} err={}",
                        article.id, e
                    );
                    vec![]
                }
            },
            Err(e) => {
                warn!(
                    "Failed to fetch comments, skipping comments for article: article_id={} err={}",
                    article.id, e
                );
                vec![]
            }
        }
    } else {
        vec![]
    };
    Some(DatasetEntry {
        id: article.id,
        url: url.clone(),
        query: query.clone(),
        origin: origin.clone(),
        article: RawValue::from_string(article_json).unwrap(),
        comments,
    })
}

/// Writes a dataset comprising scraped results from the dev.to API.
///
/// Iterates through crawl results, fetches each article and its comments,
/// and the dataset manifest as a JSON line file.
///
/// # Arguments
///
/// * `results` - HashMap of dev.to crawl results containing articles to scrape
/// * `api` - DevTo API client
/// * `out_path` - Dataset output file path.
///
pub async fn write_dataset(
    results: &HashMap<String, CrawlResult>,
    api: &DevTo,
    out_path: &Path,
) -> Result<(), io::Error> {
    // fetch dataset entries
    let entries = results
        .values()
        .into_iter()
        .map(async |result| fetch_entry(result, api).await);
    let n_entries = entries.len();

    // write dataset write as json lines
    let mut out = OpenOptions::new()
        .read(true)
        .write(true)
        .append(true)
        .create(true)
        .open(&out_path)?;

    for entry in entries {
        // skip entries that failed to fetch
        if let Some(entry) = entry.await {
            serde_json::to_writer(&out, &entry)?;
            out.write_all(b"\n")?;
        }
    }

    info!(
        "Wrote dataset: path={} n_entries={}",
        out_path.display(),
        n_entries
    );
    Ok(())
}
