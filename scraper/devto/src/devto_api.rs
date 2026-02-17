/*
 * SC4021
 * dev.to Scraper
 */

use backoff::ExponentialBackoff;
use backoff::future::retry;
use log::info;
use reqwest;
use reqwest::header::HeaderMap;
use serde::Deserialize;
use std::error::Error;

#[derive(Debug, Deserialize)]
pub struct Article {
    pub id: u32,
    pub comments_count: u32,
}

/// dev.to API client for fetching articles and comments.
pub struct DevTo {
    api: String,
    client: reqwest::Client,
}

impl DevTo {
    /// Creates a new dev.to API client.
    ///
    /// # Arguments
    ///
    /// * `api` - Base URL of the dev.to API (e.g., `https://dev.to/api`)
    pub fn new(api: String) -> Self {
        // spoof user agent header to avoid 403 forbidden errors.
        let mut headers = HeaderMap::new();
        headers.insert("User-Agent", "Mozilla/5.0".parse().unwrap());
        Self {
            api,
            client: reqwest::ClientBuilder::new()
                .default_headers(headers)
                .build()
                .unwrap(),
        }
    }

    /// Parses the username and slug from a full dev.to article URL.
    pub fn parse_url(&self, url: &str) -> Result<(String, String), Box<dyn Error>> {
        let parsed = url::Url::parse(url)?;
        let path = parsed.path();
        let parts: Vec<&str> = path.trim_start_matches('/').split('/').collect();

        if parts.len() < 2 {
            return Err(format!("Invalid dev.to URL path: {}", path).into());
        }

        let username = parts[0].to_string();
        let slug = parts[1..].join("/");

        Ok((username, slug))
    }

    /// Fetches an article by its full dev.to URL.
    ///
    /// Parses the username and slug from the URL path and fetches the article
    /// from the dev.to API with exponential backoff retry logic.
    ///
    /// # Arguments
    ///
    /// * `url` - Full dev.to article URL (e.g., `https://dev.to/username/article-slug`)
    ///
    /// # Returns
    ///
    /// Returns the full article JSON
    ///
    /// # Errors
    ///
    /// Returns an error if the URL is invalid or the API request fails.
    pub async fn article(&self, url: &str) -> Result<String, Box<dyn Error>> {
        let (username, slug) = self.parse_url(url)?;
        let result = retry(backoff::backoff::Stop {}, async || {
            let url = format!(
                "{}/articles/{}/{}",
                self.api,
                urlencoding::encode(&username),
                urlencoding::encode(&slug)
            );
            info!("DevTo: fetching article: url={}", url);

            let article_json = self
                .client
                .get(&url)
                .send()
                .await?
                .error_for_status()?
                .text()
                .await?;
            Ok(article_json)
        })
        .await?;
        Ok(result)
    }

    /// Fetches all comments for a given article ID.
    ///
    /// Returns top-level comments with their nested child comments as threads.
    /// Uses exponential backoff retry logic for resilience.
    ///
    /// # Arguments
    ///
    /// * `article_id` - The ID of the article to fetch comments for
    ///
    /// # Returns
    ///
    /// Returns a vector of comment threads with nested children.
    ///
    /// # Errors
    ///
    /// Returns an error if the API request fails.
    pub async fn comments(&self, article_id: u32) -> Result<String, Box<dyn Error>> {
        let result = retry(ExponentialBackoff::default(), async || {
            let url = format!("{}/comments?a_id={}", self.api, article_id);
            info!("DevTo: fetching comments: url={}", url);
            let comments = self
                .client
                .get(&url)
                .send()
                .await?
                .error_for_status()?
                .text()
                .await?;
            Ok(comments)
        })
        .await?;
        Ok(result)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Creates a test DevTo client with the production API URL.
    fn test_devto() -> DevTo {
        DevTo::new("https://dev.to/api".to_string())
    }

    /// Tests URL path parsing for various dev.to article URL formats.
    #[test]
    fn test_parse_url_path() {
        let client = test_devto();

        let (username, slug) = client
            .parse_url("https://dev.to/username/article-slug")
            .unwrap();
        assert_eq!(username, "username");
        assert_eq!(slug, "article-slug");

        let (username, slug) = client
            .parse_url("https://dev.to/username/article-slug-123")
            .unwrap();
        assert_eq!(username, "username");
        assert_eq!(slug, "article-slug-123");

        let (username, slug) = client
            .parse_url(
                "https://dev.to/bytesized/byte-sized-episode-2-the-creation-of-graph-theory-34g1",
            )
            .unwrap();
        assert_eq!(username, "bytesized");
        assert_eq!(
            slug,
            "byte-sized-episode-2-the-creation-of-graph-theory-34g1"
        );

        let result = client.parse_url("https://dev.to/username");
        assert!(result.is_err());
    }
}
