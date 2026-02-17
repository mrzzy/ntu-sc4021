/*
 * SC4021
 * SearXNG Crawler
 * Integration Tests
*/

use std::collections::HashMap;

use devto::dataset;
use devto::devto_api;
use devto::searxng;

fn test_searxng() -> searxng::SearXNG {
    return searxng::SearXNG {
        searxng_api: "http://localhost:8080".to_string(),
    };
}

#[tokio::test]
async fn test_searxng_search() {
    test_searxng().search("AI coding", "dev.to").await.unwrap();
}

#[tokio::test]
async fn test_searxng_crawl() {
    assert!(
        test_searxng()
            .crawl(searxng::CrawlConfig {
                queries: &["AI coding best practices", "AI coding opinions"],
                n_urls: 100,
                domain: "dev.to",
                min_score: 0.0,
            })
            .await
            .unwrap()
            .len()
            == 100
    );
}

fn test_devto() -> devto_api::DevTo {
    return devto_api::DevTo::new("https://dev.to/api".to_string());
}

#[tokio::test]
async fn test_devto_article() {
    assert_eq!(test_devto()
        .article(
            "https://dev.to/ujja/how-devto-became-my-comfortable-corner-of-the-internet-and-my-new-year-resolution-54h8",
        )
        .await
        .unwrap().id, 3234399);
}

#[tokio::test]
async fn test_devto_comments() {
    assert!(test_devto().comments(3234399).await.unwrap().len() > 0);
}

#[tokio::test]
async fn test_dataset_fetch_entry() {
    let url = "https://dev.to/ujja/how-devto-became-my-comfortable-corner-of-the-internet-and-my-new-year-resolution-54h8";
    let entry = dataset::fetch_entry(
        &searxng::CrawlResult {
            url: url.to_string(),
            query: "AI coding best practices".to_string(),
            origin: "AI coding best practices".to_string(),
        },
        &test_devto(),
    )
    .await
    .unwrap();
    assert_eq!(entry.url, url);
}

#[tokio::test]
async fn test_dataset_write_dataset() {
    let out_file = tempfile::NamedTempFile::new().unwrap();
    let url = "https://dev.to/ujja/how-devto-became-my-comfortable-corner-of-the-internet-and-my-new-year-resolution-54h8";
    dataset::write_dataset(
        &HashMap::from([(
            url.to_string(),
            searxng::CrawlResult {
                url: url.to_string(),
                query: "AI coding best practices".to_string(),
                origin: "AI coding best practices".to_string(),
            },
        )]),
        &test_devto(),
        &out_file.path(),
    )
    .await
    .unwrap();
    out_file.close().unwrap();
}
